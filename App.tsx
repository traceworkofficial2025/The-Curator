import React, { useState, useEffect, useRef } from 'react';
import { Analytics } from '@vercel/analytics/react';
import { AppState, Message, WorkflowMode } from './types';
import { initializeGemini, generateStream, generateScopeChecklist } from './services/geminiService';
import { WorkflowCard } from './components/WorkflowCard';
import { MarkdownRenderer } from './components/MarkdownRenderer';
import { ScopeChecklistView } from './components/ScopeChecklistView';

// Robust Logo Component to handle offline/broken links
const Logo = ({ className, fallbackFontSize = "text-xl" }: { className?: string, fallbackFontSize?: string }) => {
  const [error, setError] = useState(false);
  const LOGO_URL = "https://drive.google.com/uc?export=view&id=1IDNeZ5SSvNh8wln7fQwTrTAt5ml8bQ4f";

  if (error) {
    return (
      <div className={`w-full h-full flex items-center justify-center bg-black text-neon-green font-bold font-mono ${fallbackFontSize}`}>
        C
      </div>
    );
  }

  return (
    <img 
      src={LOGO_URL} 
      alt="Curator Logo" 
      className={`object-cover w-full h-full ${className || ''}`}
      onError={() => setError(true)}
    />
  );
};

const App: React.FC = () => {
  const [apiKey, setApiKey] = useState<string>(process.env.API_KEY || '');
  const [showKeyModal, setShowKeyModal] = useState<boolean>(!process.env.API_KEY);
  const [isOffline, setIsOffline] = useState<boolean>(!navigator.onLine);
  const [installPrompt, setInstallPrompt] = useState<any>(null);
  
  // Load state from local storage or default
  const [state, setState] = useState<AppState>(() => {
    const saved = localStorage.getItem('curator_storage');
    if (saved) {
      const parsed = JSON.parse(saved);
      // Ensure we merge with defaults to avoid stale state issues
      return {
        ...parsed,
        isLoading: false, // Always reset loading on reload
        apiKey: null // API key is never stored in local storage
      };
    }
    return {
      messages: [],
      currentMode: WorkflowMode.COACH,
      isLoading: false,
      theme: 'dark', 
      apiKey: null,
      scopeChecklist: null
    };
  });

  const [input, setInput] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Force dark mode
  useEffect(() => {
    document.documentElement.classList.add('dark');
  }, []);

  // Offline listeners
  useEffect(() => {
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // PWA Install Prompt Listener
  useEffect(() => {
    const handler = (e: any) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  // Save to local storage whenever state changes (except apiKey)
  useEffect(() => {
    const { apiKey, ...persistentState } = state;
    localStorage.setItem('curator_storage', JSON.stringify(persistentState));
  }, [state]);

  useEffect(() => {
    if (apiKey) {
      initializeGemini(apiKey);
      setState(s => ({ ...s, apiKey }));
      setShowKeyModal(false);
    }
  }, [apiKey]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [state.messages]);

  const handleInstallClick = () => {
    if (!installPrompt) return;
    installPrompt.prompt();
    installPrompt.userChoice.then((choiceResult: any) => {
      if (choiceResult.outcome === 'accepted') {
        setInstallPrompt(null);
      }
    });
  };

  const handleModeChange = (mode: WorkflowMode) => {
    setState(prev => ({ ...prev, currentMode: mode }));
  };

  const handleToggleChecklistItem = (id: string) => {
    if (!state.scopeChecklist) return;
    setState(prev => ({
      ...prev,
      scopeChecklist: prev.scopeChecklist ? {
        ...prev.scopeChecklist,
        items: prev.scopeChecklist.items.map(item => 
          item.id === id ? { ...item, isCompleted: !item.isCompleted } : item
        )
      } : null
    }));
  };

  const handleResetChecklist = () => {
    setState(prev => ({ ...prev, scopeChecklist: null }));
  };

  const handleSendMessage = async () => {
    if (!input.trim() || (!apiKey && !isOffline) || state.isLoading) return;

    if (isOffline) {
       setState(prev => ({
        ...prev,
        messages: [...prev.messages, {
          id: Date.now().toString(),
          role: 'system',
          content: "⚠️ **OFFLINE MODE:** AI Core disconnected. You can access chat history, but new analysis requires an active connection.",
          timestamp: Date.now(),
          mode: state.currentMode
        }]
      }));
      return;
    }

    if (state.currentMode === WorkflowMode.SCOPE) {
      setState(prev => ({ ...prev, isLoading: true }));
      try {
        const checklist = await generateScopeChecklist(input);
        setState(prev => ({
          ...prev,
          scopeChecklist: checklist,
          isLoading: false
        }));
        setInput('');
      } catch (error) {
        setState(prev => ({
          ...prev,
          isLoading: false,
          messages: [...prev.messages, {
            id: Date.now().toString(),
            role: 'system',
            content: "⚠️ **SYSTEM FAULT:** Scope parsing failed. Input invalid.",
            timestamp: Date.now(),
            mode: state.currentMode
          }]
        }));
      }
      return;
    }

    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: input,
      timestamp: Date.now(),
      mode: state.currentMode
    };

    setState(prev => ({
      ...prev,
      messages: [...prev.messages, userMessage],
      isLoading: true
    }));
    setInput('');

    const modePrefix = `[Context: ${state.currentMode}] `;
    const fullPrompt = `${modePrefix}${userMessage.content}`;
    const newBotMessageId = (Date.now() + 1).toString();
    let botContent = '';

    try {
      const stream = await generateStream(fullPrompt, state.messages);
      
      setState(prev => ({
        ...prev,
        messages: [...prev.messages, {
          id: newBotMessageId,
          role: 'model',
          content: '',
          timestamp: Date.now(),
          mode: state.currentMode
        }]
      }));

      for await (const chunk of stream) {
        botContent += chunk;
        setState(prev => ({
          ...prev,
          messages: prev.messages.map(msg => 
            msg.id === newBotMessageId ? { ...msg, content: botContent } : msg
          )
        }));
      }
    } catch (error) {
      setState(prev => ({
        ...prev,
        messages: [...prev.messages, {
          id: Date.now().toString(),
          role: 'system',
          content: "⚠️ **NETWORK INTERRUPTION:** Secure link severed. Check credentials.",
          timestamp: Date.now(),
          mode: state.currentMode
        }]
      }));
    } finally {
      setState(prev => ({ ...prev, isLoading: false }));
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  return (
    <div className="flex h-screen bg-hacker-950 text-slate-100 overflow-hidden font-sans">
      {/* API Key Modal */}
      {showKeyModal && !isOffline && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/90 p-4">
          <div className="bg-hacker-900 rounded-lg p-8 max-w-md w-full border border-neon-green/30 shadow-[0_0_20px_rgba(0,255,65,0.1)]">
            <h2 className="text-xl font-mono font-bold mb-4 text-center text-neon-green tracking-wider">AUTHENTICATION_REQUIRED</h2>
            <p className="text-sm text-slate-400 mb-6 text-center font-mono">
              Initialize Curator Core. Input Google Gemini API Credential.
            </p>
            <input
              type="password"
              placeholder="ENTER_API_KEY"
              className="w-full p-3 rounded bg-black border border-slate-700 text-neon-green focus:border-neon-green focus:ring-1 focus:ring-neon-green outline-none font-mono text-center tracking-widest"
              onChange={(e) => setApiKey(e.target.value)}
              value={apiKey}
            />
            <button
              disabled={!apiKey}
              onClick={() => { if (apiKey) { initializeGemini(apiKey); setShowKeyModal(false); } }}
              className="w-full mt-4 py-3 bg-neon-green/10 hover:bg-neon-green/20 text-neon-green border border-neon-green/50 font-bold rounded uppercase tracking-widest transition-all disabled:opacity-30 disabled:cursor-not-allowed"
            >
              Initialize System
            </button>
            <p className="mt-6 text-[10px] text-center text-slate-600 font-mono">
              SESSION ENCRYPTED. KEY STORED IN MEMORY ONLY.
            </p>
          </div>
        </div>
      )}

      {/* Sidebar (Desktop) */}
      <aside className="hidden md:flex flex-col w-80 border-r border-slate-800 bg-hacker-900/50 backdrop-blur z-20">
        <div className="p-6 border-b border-slate-800 flex items-center gap-3">
          <div className="w-10 h-10 min-w-[2.5rem] bg-black border border-neon-green rounded flex items-center justify-center shadow-[0_0_10px_rgba(0,255,65,0.2)] overflow-hidden">
            <Logo />
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-widest text-white font-mono">CURATOR</h1>
            <div className={`text-[10px] animate-pulse ${isOffline ? 'text-neon-red' : 'text-neon-green'}`}>
               ● {isOffline ? 'OFFLINE MODE' : 'SYSTEM ONLINE'}
            </div>
          </div>
        </div>
        
        <div className="flex-1 overflow-y-auto p-4 space-y-3 scrollbar-hide">
          <div className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-2 px-1 font-mono">Modules</div>
          {Object.values(WorkflowMode).map(mode => (
            <WorkflowCard 
              key={mode} 
              mode={mode} 
              isSelected={state.currentMode === mode} 
              onClick={() => handleModeChange(mode)} 
            />
          ))}
        </div>

        {/* System Status Footer */}
        <div className="p-4 border-t border-slate-800 bg-black/40">
           {installPrompt && (
              <button 
                onClick={handleInstallClick}
                className="w-full mb-3 py-2 bg-neon-blue/10 hover:bg-neon-blue/20 text-neon-blue border border-neon-blue/50 text-xs font-mono font-bold uppercase tracking-wider rounded transition-all animate-pulse-slow"
              >
                [⬇] DOWNLOAD APP
              </button>
           )}
           <div className="flex justify-between items-center text-[10px] font-mono text-slate-500 mb-2">
              <span>DEFENSE: <span className={isOffline ? "text-neon-red" : "text-neon-green"}>{isOffline ? 'OFFLINE' : 'ACTIVE'}</span></span>
              <span>OFFENSE: <span className="text-neon-red">STANDBY</span></span>
           </div>
           <div className="w-full bg-slate-900 h-1 rounded-full overflow-hidden">
              <div className={`h-full w-2/3 animate-pulse ${isOffline ? 'bg-neon-red' : 'bg-slate-700'}`}></div>
           </div>
           <button 
             onClick={() => { setState(s => ({...s, messages: [], scopeChecklist: null})) }}
             className="mt-4 w-full py-2 border border-slate-800 hover:border-neon-red/50 text-slate-500 hover:text-neon-red text-xs font-mono uppercase tracking-wider transition-colors"
           >
             Purge Session
           </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col relative h-full">
        {/* Mobile Header */}
        <div className="md:hidden flex justify-between items-center p-4 border-b border-slate-800 bg-hacker-950 sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 min-w-[2rem] bg-black border border-neon-green rounded flex items-center justify-center overflow-hidden">
              <Logo fallbackFontSize="text-lg" />
            </div>
            <span className="font-bold font-mono tracking-widest">CURATOR</span>
          </div>
          <div className={`w-2 h-2 rounded-full animate-pulse shadow-[0_0_8px_currentColor] ${isOffline ? 'bg-neon-red text-neon-red' : 'bg-neon-green text-neon-green'}`}></div>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-6 relative">
          {state.currentMode === WorkflowMode.SCOPE && state.scopeChecklist ? (
             <ScopeChecklistView 
                checklist={state.scopeChecklist} 
                onToggleItem={handleToggleChecklistItem}
                onReset={handleResetChecklist}
              />
          ) : (
            <>
              {state.messages.length === 0 && (
                <div className="flex h-full flex-col items-center justify-center text-center p-6 opacity-40 select-none pointer-events-none">
                  <div className="w-24 h-24 border border-dashed border-slate-700 rounded-full flex items-center justify-center mb-6 animate-[spin_10s_linear_infinite]">
                     <div className="w-20 h-20 border border-slate-800 rounded-full flex items-center justify-center overflow-hidden p-2">
                        <div className="w-full h-full rounded-full overflow-hidden opacity-50">
                           <Logo fallbackFontSize="text-4xl" />
                        </div>
                     </div>
                  </div>
                  <h2 className="text-2xl font-mono font-bold mb-2 text-slate-300">
                    {isOffline ? 'OFFLINE ARCHIVE' : 'AWAITING INPUT'}
                  </h2>
                  <p className="max-w-md text-slate-500 font-mono text-xs">
                    {isOffline ? 'Connection severed. History read-only.' : 'Curator Codex Ready.\nSelect module. Initiate sequence.'}
                  </p>
                </div>
              )}

              {state.messages.map((msg) => (
                <div 
                  key={msg.id} 
                  className={`flex w-full ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div 
                    className={`
                      max-w-[95%] md:max-w-[85%] lg:max-w-[75%] p-4 rounded-sm border backdrop-blur-sm
                      ${msg.role === 'user' 
                        ? 'bg-neon-green/5 border-neon-green/30 text-neon-green text-right font-mono' 
                        : 'bg-black/80 border-slate-800 text-slate-200 w-full'
                      }
                    `}
                  >
                    <div className={`flex items-center ${msg.role === 'user' ? 'justify-end' : 'justify-between'} mb-2 border-b border-slate-800/50 pb-1`}>
                      {msg.role !== 'user' && (
                        <div className="flex items-center gap-2">
                           <span className="text-[10px] font-bold text-neon-blue uppercase tracking-widest font-mono">
                             {msg.role === 'system' ? ':: SYSTEM ALERT' : ':: CODEX RESPONSE'}
                           </span>
                           {msg.mode && (
                             <span className="text-[10px] text-slate-600 font-mono border-l border-slate-800 pl-2">
                               MOD: {msg.mode}
                             </span>
                           )}
                        </div>
                      )}
                      <span className="text-[10px] text-slate-600 font-mono">
                        {new Date(msg.timestamp).toLocaleTimeString([], { hour12: false })}
                      </span>
                    </div>
                    
                    {msg.role === 'user' ? (
                      <div className="whitespace-pre-wrap text-sm md:text-base selection:bg-neon-green selection:text-black">
                        {`> ${msg.content}`}
                      </div>
                    ) : (
                      <MarkdownRenderer content={msg.content} />
                    )}
                  </div>
                </div>
              ))}
              <div ref={messagesEndRef} />
            </>
          )}
        </div>

        {/* Input Area */}
        <div className="p-4 bg-hacker-950 border-t border-slate-800 z-20">
          <div className="max-w-4xl mx-auto relative group">
             {state.isLoading && (
               <div className="absolute -top-6 left-0 text-[10px] text-neon-green font-mono animate-pulse flex items-center gap-2">
                 <span>PROCESSING DATA STREAM</span>
                 <span className="block w-2 h-2 bg-neon-green"></span>
               </div>
             )}
            <div className={`relative flex items-end gap-2 bg-black rounded p-2 border transition-colors ${isOffline ? 'border-neon-red/50' : 'border-slate-800 focus-within:border-neon-green'}`}>
              <span className={`pb-3 pl-2 font-mono select-none ${isOffline ? 'text-neon-red' : 'text-neon-green'}`}>{'>'}</span>
              <textarea
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={isOffline ? "CONNECTION LOST. VIEWING MODE." : (state.currentMode === WorkflowMode.SCOPE && state.scopeChecklist ? "CHECKLIST ACTIVE. RESET TO NEW." : "ENTER COMMAND...")}
                disabled={isOffline || (state.currentMode === WorkflowMode.SCOPE && state.scopeChecklist !== null)}
                className="w-full bg-transparent border-none text-slate-200 placeholder-slate-700 focus:ring-0 resize-none max-h-32 py-3 px-2 font-mono text-sm leading-relaxed disabled:opacity-50 disabled:cursor-not-allowed"
                rows={1}
                spellCheck={false}
              />
              <button
                onClick={handleSendMessage}
                disabled={!input.trim() || state.isLoading || isOffline}
                className="mb-1 p-2 text-slate-500 hover:text-neon-green disabled:opacity-30 transition-colors"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 10 4 15 9 20"/><path d="M20 4v7a4 4 0 0 1-4 4H4"/></svg>
              </button>
            </div>
            <div className="mt-2 flex justify-between px-1 text-[10px] font-mono text-slate-600">
               <span>CONTEXT: {state.currentMode.toUpperCase()}</span>
               <span className={isOffline ? 'text-neon-red' : ''}>{isOffline ? 'OFFLINE // LOCAL CACHE ONLY' : 'SECURE CHANNEL // AUTHORIZED USE ONLY'}</span>
            </div>
          </div>
        </div>
      </main>

      {/* Vercel Web Analytics */}
      <Analytics />
    </div>
  );
};

export default App;
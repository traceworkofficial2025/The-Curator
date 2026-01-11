import React, { useMemo } from 'react';
import { ScopeChecklist, ChecklistItem } from '../types';

interface ScopeChecklistViewProps {
  checklist: ScopeChecklist;
  onToggleItem: (id: string) => void;
  onReset: () => void;
}

export const ScopeChecklistView: React.FC<ScopeChecklistViewProps> = ({ checklist, onToggleItem, onReset }) => {
  const groupedItems = useMemo(() => {
    const groups: Record<string, ChecklistItem[]> = {};
    checklist.items.forEach(item => {
      if (!groups[item.category]) {
        groups[item.category] = [];
      }
      groups[item.category].push(item);
    });
    return groups;
  }, [checklist]);

  const progress = useMemo(() => {
    const total = checklist.items.length;
    const completed = checklist.items.filter(i => i.isCompleted).length;
    return total === 0 ? 0 : Math.round((completed / total) * 100);
  }, [checklist]);

  return (
    <div className="flex flex-col h-full bg-hacker-900 rounded border border-slate-800 shadow-sm overflow-hidden">
      {/* Header */}
      <div className="p-6 border-b border-slate-800 bg-black">
        <div className="flex justify-between items-start mb-4">
          <div>
             <h2 className="text-xl font-bold font-mono text-neon-green tracking-wider">{checklist.programName}</h2>
             <p className="text-xs text-slate-500 font-mono uppercase">Target Acquisition & Scope</p>
          </div>
          <button 
            onClick={onReset}
            className="text-[10px] px-3 py-1.5 rounded border border-slate-700 hover:border-neon-red hover:text-neon-red text-slate-500 font-mono uppercase tracking-wider transition-colors"
          >
            Abort / New
          </button>
        </div>

        {/* Progress Bar */}
        <div className="space-y-2">
          <div className="flex justify-between text-[10px] font-mono font-bold text-slate-500">
            <span>COMPLETION STATUS</span>
            <span className="text-neon-green">{progress}%</span>
          </div>
          <div className="h-1 w-full bg-slate-900 rounded-full overflow-hidden">
            <div 
              className="h-full bg-neon-green shadow-[0_0_10px_#00ff41] transition-all duration-500 ease-out" 
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      </div>

      {/* Checklist Items */}
      <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-8 scrollbar-hide">
        {(Object.entries(groupedItems) as [string, ChecklistItem[]][]).map(([category, items]) => (
          <div key={category} className="animate-in fade-in slide-in-from-bottom-2 duration-500">
            <h3 className="text-xs font-bold text-neon-blue uppercase tracking-widest mb-3 px-2 flex items-center gap-2 font-mono">
              {category}
              <span className="h-px flex-1 bg-slate-800"></span>
            </h3>
            <div className="space-y-2">
              {items.map(item => (
                <label 
                  key={item.id} 
                  className={`
                    group flex items-start gap-3 p-3 rounded border transition-all cursor-pointer select-none
                    ${item.isCompleted 
                      ? 'bg-black/50 border-slate-800 opacity-50' 
                      : 'bg-black border-slate-700 hover:border-neon-green hover:shadow-[0_0_5px_rgba(0,255,65,0.2)]'
                    }
                  `}
                >
                  <div className="relative flex items-center justify-center pt-1 shrink-0">
                    <input 
                      type="checkbox" 
                      checked={item.isCompleted}
                      onChange={() => onToggleItem(item.id)}
                      className="peer sr-only"
                    />
                    <div className={`
                      w-4 h-4 rounded-sm border flex items-center justify-center transition-colors
                      ${item.isCompleted 
                        ? 'bg-neon-green border-neon-green text-black' 
                        : 'bg-transparent border-slate-500 group-hover:border-neon-green'
                      }
                    `}>
                      {item.isCompleted && (
                        <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                      )}
                    </div>
                  </div>
                  <span className={`text-sm leading-relaxed font-mono ${item.isCompleted ? 'text-slate-600 line-through decoration-slate-700' : 'text-slate-300'}`}>
                    {item.task}
                  </span>
                </label>
              ))}
            </div>
          </div>
        ))}
        
        {checklist.items.length === 0 && (
           <div className="text-center py-10 text-slate-600 font-mono text-xs">
              NO TASKS IDENTIFIED.
           </div>
        )}
      </div>
    </div>
  );
};
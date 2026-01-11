import React from 'react';
import { WorkflowMode } from '../types';
import { MODE_DESCRIPTIONS, MODE_ICONS } from '../constants';

interface WorkflowCardProps {
  mode: WorkflowMode;
  isSelected: boolean;
  onClick: () => void;
}

const IconMap: Record<string, React.ReactNode> = {
  "School": <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m4 6 8-4 8 4"/><path d="m18 10 4 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-8l4-2"/><path d="M14 22v-4a2 2 0 0 0-2-2v0a2 2 0 0 0-2 2v4"/><path d="M18 5v17"/><path d="M6 5v17"/><circle cx="12" cy="9" r="2"/></svg>,
  "Description": <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><polyline points="14 2 14 8 20 8"/><path d="M16 13H8"/><path d="M16 17H8"/><path d="M10 9H8"/></svg>,
  "Code": <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>,
  "Nightlight": <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>,
  "Bolt": <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12 13 2 11 2 2 12 10 12 2 22 11 22 21 12"/></svg>,
  "Assignment": <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><rect x="8" y="2" width="8" height="4" rx="1" ry="1"/><path d="m9 14 2 2 4-4"/></svg>,
};

export const WorkflowCard: React.FC<WorkflowCardProps> = ({ mode, isSelected, onClick }) => {
  return (
    <button
      onClick={onClick}
      className={`
        relative group flex flex-col items-start p-3 rounded border transition-all duration-300 w-full text-left
        ${isSelected 
          ? 'bg-neon-green/10 border-neon-green shadow-[0_0_10px_rgba(0,255,65,0.15)]' 
          : 'bg-black border-slate-800 hover:border-slate-600 hover:bg-slate-900'
        }
      `}
    >
      <div className={`mb-2 p-1.5 rounded ${isSelected ? 'bg-black text-neon-green' : 'bg-slate-900 text-slate-500'}`}>
        {IconMap[MODE_ICONS[mode]]}
      </div>
      <h3 className={`font-bold text-xs mb-1 font-mono uppercase tracking-wider ${isSelected ? 'text-neon-green' : 'text-slate-400'}`}>
        {mode}
      </h3>
      <p className="text-[10px] text-slate-500 line-clamp-2 font-mono leading-tight">
        {MODE_DESCRIPTIONS[mode]}
      </p>
    </button>
  );
};
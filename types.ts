export type Role = 'user' | 'model' | 'system';

export interface Message {
  id: string;
  role: Role;
  content: string;
  timestamp: number;
  mode?: WorkflowMode; // The mode used to generate this
}

export enum WorkflowMode {
  COACH = 'Coach',
  REPORT = 'Report Generator',
  SCRIPT = 'Script Assistant',
  TONIGHT = 'Tonight Workflow',
  AMPLIFIER = 'Impact Amplifier',
  SCOPE = 'Scope Analyzer',
}

export interface ChecklistItem {
  id: string;
  category: string;
  task: string;
  isCompleted: boolean;
}

export interface ScopeChecklist {
  programName: string;
  items: ChecklistItem[];
}

export interface AppState {
  messages: Message[];
  currentMode: WorkflowMode;
  isLoading: boolean;
  theme: 'light' | 'dark';
  apiKey: string | null;
  scopeChecklist: ScopeChecklist | null;
}

export interface GeminResponseChunk {
  text: string;
}
import { create } from 'zustand';
import { ParsedCommand, ResolvedItem } from '../services/nlpConstants';

export type AiMode = 'basic_ai' | 'llm';

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: number;
  /** Optional: rendered attachment card (e.g. inventory query results) */
  attachmentData?: {
    type: 'inventory_list' | 'metric';
    payload: any;
  };
}

export interface PendingContext {
  type: 'DISAMBIGUATE';
  originalCommand: ParsedCommand;
  candidates: ResolvedItem[];
  timestamp: number;
}

interface ChatState {
  /** Current interaction mode — only Basic AI or Advanced LLM */
  aiMode: AiMode;
  setAiMode: (mode: AiMode) => void;

  /** Chat message history (persisted in memory, cleared on app restart) */
  messages: ChatMessage[];
  addMessage: (msg: Omit<ChatMessage, 'id' | 'timestamp'>) => void;
  clearMessages: () => void;

  /** Processing state for the AI pipeline */
  isAiProcessing: boolean;
  setAiProcessing: (val: boolean) => void;

  /** Multi-candidate disambiguation state */
  pendingContext: PendingContext | null;
  setPendingContext: (context: PendingContext | null) => void;
  clearPendingContext: () => void;
  getPendingContext: () => PendingContext | null;
}

let _msgCounter = 0;

export const useChatStore = create<ChatState>((set, get) => ({
  aiMode: 'basic_ai',
  setAiMode: (mode) => set({ aiMode: mode }),

  messages: [],
  addMessage: (msg) => {
    const newMsg: ChatMessage = {
      ...msg,
      id: `msg_${++_msgCounter}_${Date.now()}`,
      timestamp: Date.now(),
    };
    set((s) => ({ messages: [...s.messages, newMsg] }));
  },
  clearMessages: () => set({ messages: [] }),

  isAiProcessing: false,
  setAiProcessing: (val) => set({ isAiProcessing: val }),

  pendingContext: null,
  setPendingContext: (context) => set({ pendingContext: context }),
  clearPendingContext: () => set({ pendingContext: null }),
  getPendingContext: () => {
    const { pendingContext } = get();
    if (!pendingContext) return null;
    if (Date.now() - pendingContext.timestamp > 60000) {
      set({ pendingContext: null });
      return null;
    }
    return pendingContext;
  },
}));


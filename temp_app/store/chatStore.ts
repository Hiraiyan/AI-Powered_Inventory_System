import { create } from 'zustand';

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
}));

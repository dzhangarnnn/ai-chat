import { create } from 'zustand';
import { useCallback, useSyncExternalStore } from 'react';

interface MessageMeta {
  role: 'user' | 'assistant';
  isStreaming: boolean;
}

interface Store {
  messageIds: string[];
  metadata: Record<string, MessageMeta>;
  contents: Map<string, string>;
  isGenerating: boolean;
  
  addMessage: (role: 'user' | 'assistant', content?: string) => string;
  appendChunk: (id: string, text: string) => void;
  finishStreaming: (id: string) => void;
  setGenerating: (v: boolean) => void;
  clear: () => void;
}

const listeners = new Set<() => void>();
let rafScheduled = false;

const notify = () => {
  if (!rafScheduled) {
    rafScheduled = true;
    requestAnimationFrame(() => {
      rafScheduled = false;
      listeners.forEach(fn => fn());
    });
  }
};

export const useStore = create<Store>()((set, get) => ({
  messageIds: [],
  metadata: {},
  contents: new Map(),
  isGenerating: false,

  addMessage: (role, content = '') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    get().contents.set(id, content);
    set(s => ({
      messageIds: [...s.messageIds, id],
      metadata: { ...s.metadata, [id]: { role, isStreaming: role === 'assistant' } }
    }));
    notify();
    return id;
  },

  appendChunk: (id, text) => {
    const contents = get().contents;
    contents.set(id, (contents.get(id) || '') + text);
    notify();
  },

  finishStreaming: (id) => {
    set(s => ({
      metadata: { ...s.metadata, [id]: { ...s.metadata[id], isStreaming: false } },
      isGenerating: false
    }));
  },

  setGenerating: (v) => set({ isGenerating: v }),

  clear: () => {
    get().contents.clear();
    set({ messageIds: [], metadata: {}, isGenerating: false });
    notify();
  }
}));

export const useMessage = (id: string) => {
  const subscribe = useCallback((cb: () => void) => {
    listeners.add(cb);
    return () => listeners.delete(cb);
  }, []);
  
  const getSnapshot = useCallback(() => 
    useStore.getState().contents.get(id) || '', [id]);
  
  const content = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  const meta = useStore(useCallback(s => s.metadata[id], [id]));
  
  return { content, isStreaming: meta?.isStreaming ?? false, role: meta?.role ?? 'assistant' };
};

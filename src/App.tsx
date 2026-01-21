import { useRef, useState, useEffect, useCallback } from 'react';
import { Virtuoso, type VirtuosoHandle } from 'react-virtuoso';
import { useStore } from './store';
import { Message } from './Message';

const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });

export default function App() {
  const messageIds = useStore(s => s.messageIds);
  const isGenerating = useStore(s => s.isGenerating);
  const addMessage = useStore(s => s.addMessage);
  const appendChunk = useStore(s => s.appendChunk);
  const finishStreaming = useStore(s => s.finishStreaming);
  const setGenerating = useStore(s => s.setGenerating);
  const clear = useStore(s => s.clear);
  
  const virtuosoRef = useRef<VirtuosoHandle>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [autoScroll, setAutoScroll] = useState(true);
  const [inputValue, setInputValue] = useState('');
  const currentMsgId = useRef<string | null>(null);
  const userScrolledUp = useRef(false);
  const lastScrollTop = useRef(0);
  
  useEffect(() => {
    const handler = (e: MessageEvent) => {
      const { type, messageId, text } = e.data;
      
      if (type === 'chunk' && messageId === currentMsgId.current) {
        appendChunk(messageId, text);
      }
      
      if (type === 'done' && messageId === currentMsgId.current) {
        finishStreaming(messageId);
        currentMsgId.current = null;
      }
    };
    
    worker.addEventListener('message', handler);
    return () => worker.removeEventListener('message', handler);
  }, [appendChunk, finishStreaming]);
  
  useEffect(() => {
    if (!isGenerating || !autoScroll) return;
    
    const scrollToBottom = () => {
      if (autoScroll && virtuosoRef.current) {
        virtuosoRef.current.scrollToIndex({
          index: messageIds.length - 1,
          align: 'end',
          behavior: 'auto'
        });
      }
    };
    
    scrollToBottom();
    const interval = setInterval(scrollToBottom, 150);
    
    return () => clearInterval(interval);
  }, [isGenerating, autoScroll, messageIds.length]);
  
  const handleScroll = useCallback((e: React.UIEvent<HTMLDivElement>) => {
    if (!isGenerating) return;
    
    const target = e.target as HTMLElement;
    const scrollTop = target.scrollTop;
    const scrollHeight = target.scrollHeight;
    const clientHeight = target.clientHeight;
    
    const isScrollingUp = scrollTop < lastScrollTop.current;
    lastScrollTop.current = scrollTop;
    
    const distanceFromBottom = scrollHeight - scrollTop - clientHeight;
    
    if (isScrollingUp && distanceFromBottom > 100) {
      userScrolledUp.current = true;
      setAutoScroll(false);
    }
    
    if (distanceFromBottom < 50) {
      userScrolledUp.current = false;
      setAutoScroll(true);
    }
  }, [isGenerating]);
  
  const handleGenerate = useCallback(() => {
    if (isGenerating) return;
    
    addMessage('user', 'Generate a long response with 10,000 words.');
    const id = addMessage('assistant');
    currentMsgId.current = id;
    setGenerating(true);
    setAutoScroll(true);
    userScrolledUp.current = false;
    
    worker.postMessage({
      type: 'start',
      messageId: id,
      config: {
        totalWords: 10000,
        wordsPerChunk: 3,
        chunkIntervalMs: 30
      }
    });
  }, [isGenerating, addMessage, setGenerating]);
  
  const handleStop = useCallback(() => {
    worker.postMessage({ type: 'stop' });
    if (currentMsgId.current) {
      finishStreaming(currentMsgId.current);
    }
    currentMsgId.current = null;
  }, [finishStreaming]);

  const scrollToBottom = useCallback(() => {
    setAutoScroll(true);
    userScrolledUp.current = false;
    virtuosoRef.current?.scrollToIndex({
      index: messageIds.length - 1,
      align: 'end',
      behavior: 'smooth'
    });
  }, [messageIds.length]);
  
  return (
    <div className="flex flex-col h-screen bg-white">
      <header className="flex-shrink-0 border-b px-4 py-3 flex items-center justify-between">
        <span className="font-medium">AI Chat</span>
        <div className="flex items-center gap-3 text-sm">
          <span className="text-gray-400">
            {messageIds.length} messages
          </span>
          {messageIds.length > 0 && (
            <button 
              onClick={clear} 
              disabled={isGenerating}
              className="text-gray-500 hover:text-gray-700 disabled:opacity-50"
            >
              Clear
            </button>
          )}
        </div>
      </header>
      
      <div ref={containerRef} className="flex-1 overflow-hidden">
        {messageIds.length === 0 ? (
          <div className="h-full flex items-center justify-center text-gray-400">
            Click "Generate" to start
          </div>
        ) : (
          <Virtuoso
            ref={virtuosoRef}
            data={messageIds}
            itemContent={(_, id) => <Message id={id} />}
            style={{ height: '100%' }}
            overscan={200}
            onScroll={handleScroll}
          />
        )}
      </div>
      
      <footer className="flex-shrink-0 border-t px-4 py-3">
        <div className="max-w-3xl mx-auto flex gap-2">
          <input
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            placeholder="Type here to test UI responsiveness..."
            className="flex-1 px-3 py-2 border rounded text-sm focus:outline-none focus:ring-2 focus:ring-black/10"
          />
          
          {isGenerating ? (
            <button
              onClick={handleStop}
              className="px-4 py-2 bg-red-500 text-white rounded text-sm hover:bg-red-600"
            >
              Stop
            </button>
          ) : (
            <button
              onClick={handleGenerate}
              className="px-4 py-2 bg-black text-white rounded text-sm hover:bg-gray-800"
            >
              Generate
            </button>
          )}
        </div>
        
        {!autoScroll && isGenerating && (
          <div className="max-w-3xl mx-auto mt-2">
            <button
              onClick={scrollToBottom}
              className="w-full py-1 text-sm text-gray-500 hover:text-gray-700"
            >
              ↓ Resume auto-scroll
            </button>
          </div>
        )}
      </footer>
    </div>
  )
}

import { memo, useMemo } from 'react';
import { useMessage } from './store';

interface Props { id: string }

function parseMarkdown(text: string): React.ReactNode[] {
  const result: React.ReactNode[] = [];
  let key = 0;

  const parts = text.split(/(```[\s\S]*?```)/g);
  
  for (const part of parts) {
    if (part.startsWith('```')) {
      const code = part.slice(3, -3).replace(/^\w*\n?/, '');
      result.push(
        <pre key={key++} className="my-2 p-3 bg-gray-100 rounded text-xs font-mono overflow-x-auto">
          <code>{code}</code>
        </pre>
      );
    } else {
      const segments = part.split(/(\*\*[^*]+\*\*)/g);
      const inlineContent: React.ReactNode[] = [];
      
      for (const seg of segments) {
        if (seg.startsWith('**') && seg.endsWith('**')) {
          inlineContent.push(
            <strong key={key++} className="font-semibold">
              {seg.slice(2, -2)}
            </strong>
          );
        } else if (seg) {
          inlineContent.push(<span key={key++}>{seg}</span>);
        }
      }
      
      if (inlineContent.length > 0) {
        result.push(<span key={key++}>{inlineContent}</span>);
      }
    }
  }
  
  return result;
}

export const Message = memo(function Message({ id }: Props) {
  const { content, isStreaming, role } = useMessage(id);
  
  const isUser = role === 'user';
  
  const parsed = useMemo(() => {
    if (!content) return null;
    return parseMarkdown(content);
  }, [content]);
  
  return (
    <div className={`py-4 px-4 ${isUser ? 'bg-white' : 'bg-gray-50'}`}>
      <div className="max-w-3xl mx-auto">
        <div className="text-xs text-gray-500 mb-1">
          {isUser ? 'You' : 'Assistant'}
        </div>
        <div className={`text-sm whitespace-pre-wrap ${isStreaming ? 'streaming' : ''}`}>
          {parsed || <span className="text-gray-400">...</span>}
        </div>
      </div>
    </div>
  );
});

const LOREM_WORDS = [
  'lorem', 'ipsum', 'dolor', 'sit', 'amet', 'consectetur', 'adipiscing', 'elit',
  'sed', 'do', 'eiusmod', 'tempor', 'incididunt', 'ut', 'labore', 'et', 'dolore',
  'magna', 'aliqua', 'enim', 'ad', 'minim', 'veniam', 'quis', 'nostrud',
  'exercitation', 'ullamco', 'laboris', 'nisi', 'aliquip', 'ex', 'ea', 'commodo',
  'consequat', 'duis', 'aute', 'irure', 'in', 'reprehenderit', 'voluptate',
  'velit', 'esse', 'cillum', 'fugiat', 'nulla', 'pariatur', 'excepteur', 'sint',
  'occaecat', 'cupidatat', 'non', 'proident', 'sunt', 'culpa', 'qui', 'officia',
  'deserunt', 'mollit', 'anim', 'id', 'est', 'laborum'
];

const CODE_SNIPPETS = [
  'const data = await fetch(url);',
  'function handleClick() { setState(prev => !prev); }',
  'const [state, setState] = useState(initialValue);',
  'useEffect(() => { loadData(); }, []);',
  'export default function Component() { return <div />; }',
  'const result = items.filter(x => x.active).map(x => x.name);',
];

let isGenerating = false;
let wordCount = 0;

function generateWords(count: number): string {
  const words: string[] = [];
  
  for (let i = 0; i < count; i++) {
    wordCount++;
    
    if (wordCount % 200 === 0) {
      const snippet = CODE_SNIPPETS[Math.floor(Math.random() * CODE_SNIPPETS.length)];
      words.push(`\n\n\`\`\`javascript\n${snippet}\n\`\`\`\n\n`);
    }
    else if (wordCount % 30 === 0) {
      const word = LOREM_WORDS[Math.floor(Math.random() * LOREM_WORDS.length)];
      words.push(`**${word}**`);
    }
    else if (wordCount % 15 === 0) {
      words[words.length - 1] += '.';
      const word = LOREM_WORDS[Math.floor(Math.random() * LOREM_WORDS.length)];
      words.push(word.charAt(0).toUpperCase() + word.slice(1));
    }
    else if (wordCount % 50 === 0) {
      words[words.length - 1] += '.';
      words.push('\n\n');
      const word = LOREM_WORDS[Math.floor(Math.random() * LOREM_WORDS.length)];
      words.push(word.charAt(0).toUpperCase() + word.slice(1));
    }
    else {
      words.push(LOREM_WORDS[Math.floor(Math.random() * LOREM_WORDS.length)]);
    }
  }
  
  return words.join(' ');
}

self.onmessage = async (e: MessageEvent) => {
  const { type, messageId, config } = e.data;
  
  if (type === 'start') {
    isGenerating = true;
    wordCount = 0;
    const { totalWords, wordsPerChunk, chunkIntervalMs } = config;
    
    let generated = 0;
    let batch: string[] = [];
    let lastFlush = performance.now();
    
    const flush = () => {
      if (batch.length > 0) {
        self.postMessage({ type: 'chunk', messageId, text: batch.join('') });
        batch = [];
        lastFlush = performance.now();
      }
    };
    
    while (generated < totalWords && isGenerating) {
      const chunk = generateWords(wordsPerChunk) + ' ';
      batch.push(chunk);
      generated += wordsPerChunk;
      
      const timeSinceFlush = performance.now() - lastFlush;
      if (batch.length >= 5 || timeSinceFlush >= 16) {
        flush();
      }
      
      await new Promise(r => setTimeout(r, chunkIntervalMs));
    }
    
    flush();
    self.postMessage({ type: 'done', messageId });
    isGenerating = false;
  }
  
  if (type === 'stop') {
    isGenerating = false;
  }
};

export {};

import React, { useState } from 'react';
import { 
  FileCode2, Folder, FolderOpen, Globe, RotateCcw, 
  Terminal, Search, Play, Settings, RefreshCw, Layers
} from 'lucide-react';
import TerminalView from './TerminalView.tsx';

// Mock high-fidelity code bases for our interactive editor preview
const MOCK_CODES: Record<string, string> = {
  'ChatInterface.tsx': `import React, { useState } from 'react';
import { Send, Bot, User, Command } from 'lucide-react';

export default function ChatInterface() {
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState([
    { role: 'ai', content: 'SYSTEM ACTIVE. DEEPSEEK V4 OPERATIONAL.' }
  ]);

  const handleSend = () => {
    if (!input.trim()) return;
    setMessages(prev => [...prev, { role: 'user', content: input }]);
    setInput('');
  };

  return (
    <div className="flex flex-col h-full bg-[#0d0d11]/80 backdrop-blur-xl">
      <div className="p-4 border-b border-white/5">
        <h2 className="text-sm font-bold text-white">Atom AI Assistant</h2>
      </div>
      {/* Dynamic streaming messages */}
    </div>
  );
}`,
  'Dashboard.tsx': `import React from 'react';
import { Activity, Layers, Terminal } from 'lucide-react';

export default function Dashboard() {
  return (
    <div className="p-6 space-y-6 bg-[#09090c]">
      <h1 className="text-xl font-extrabold text-white">Agent Operations Hub</h1>
      <div className="grid grid-cols-3 gap-6">
        <StatCard title="Active Pipelines" value="12/12" color="blue" />
        <StatCard title="Files Written" value="1,492" color="cyan" />
        <StatCard title="Audit Health" value="100%" color="emerald" />
      </div>
    </div>
  );
}`,
  'App.tsx': `import React, { useState } from 'react';
import { Bot, LayoutGrid, FolderGit2 } from 'lucide-react';
import ChatInterface from './components/ChatInterface';
import IDEWorkspace from './components/IDEWorkspace';

export default function App() {
  const [activeTab, setActiveTab] = useState('dashboard');

  return (
    <div className="flex h-screen bg-[#09090c] text-white">
      <aside className="w-64 border-r border-white/10 p-6">
        <Logo />
        <Navigation active={activeTab} onChange={setActiveTab} />
      </aside>
      <main className="flex-1 flex overflow-hidden">
        <IDEWorkspace />
      </main>
    </div>
  );
}`
};

export default function IDEWorkspace() {
  const [activeTab, setActiveTab] = useState<'code' | 'browser'>('code');
  const [showTerminal, setShowTerminal] = useState(true);
  const [selectedFile, setSelectedFile] = useState('ChatInterface.tsx');
  const [searchQuery, setSearchQuery] = useState('');
  const [isRefreshing, setIsRefreshing] = useState(false);

  const handleRefresh = () => {
    setIsRefreshing(true);
    const iframe = document.querySelector('iframe');
    if (iframe) {
      iframe.src = iframe.src;
    }
    setTimeout(() => setIsRefreshing(false), 800);
  };

  const currentCode = MOCK_CODES[selectedFile] || `// Viewing file: ${selectedFile}\n// No preview content generated.`;

  return (
    <div className="flex flex-col md:flex-row h-full w-full bg-[var(--color-bg-base)] overflow-hidden">
      {/* Premium File Explorer */}
      <div className="hidden md:flex w-60 bg-[var(--color-surface-panel)] border-r border-[var(--color-border-subtle)] flex-col shrink-0">
        <div className="p-4 flex items-center justify-between border-b border-[var(--color-border-subtle)]">
          <span className="text-[10px] font-extrabold text-[var(--color-accent-cyan)] uppercase tracking-widest font-mono">CODE EXPLORER</span>
          <span className="px-1.5 py-0.5 bg-blue-500/10 border border-blue-500/20 text-blue-400 text-[9px] font-mono font-bold rounded">WORKSPACE</span>
        </div>
        
        {/* Search Files */}
        <div className="p-3 border-b border-[var(--color-border-subtle)]">
          <div className="flex items-center gap-2 px-3 py-1.5 bg-[var(--color-surface-input)] border border-[var(--color-border-subtle)] rounded-lg text-xs">
            <Search className="w-3.5 h-3.5 text-[var(--color-text-muted)]" />
            <input 
              type="text" 
              placeholder="Search workspace..." 
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="bg-transparent border-none outline-none w-full text-xs text-white placeholder-[var(--color-text-muted)]"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto py-3 px-2 space-y-1 font-mono">
          <FileFolder name="src" defaultOpen>
            <FileFolder name="components" defaultOpen>
              <FileItem name="ChatInterface.tsx" active={selectedFile === 'ChatInterface.tsx'} onClick={() => { setSelectedFile('ChatInterface.tsx'); setActiveTab('code'); }} />
              <FileItem name="Dashboard.tsx" active={selectedFile === 'Dashboard.tsx'} onClick={() => { setSelectedFile('Dashboard.tsx'); setActiveTab('code'); }} />
              <FileItem name="IDEWorkspace.tsx" active={selectedFile === 'IDEWorkspace.tsx'} onClick={() => { setSelectedFile('IDEWorkspace.tsx'); setActiveTab('code'); }} />
            </FileFolder>
            <FileItem name="App.tsx" active={selectedFile === 'App.tsx'} onClick={() => { setSelectedFile('App.tsx'); setActiveTab('code'); }} />
          </FileFolder>
          <FileItem name="package.json" active={selectedFile === 'package.json'} onClick={() => { setSelectedFile('package.json'); setActiveTab('code'); }} />
        </div>
      </div>

      {/* Editor & Web Preview Viewports */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Workspace Tab Bar */}
        <div className="flex items-center justify-between bg-[var(--color-surface-panel)] border-b border-[var(--color-border-subtle)] shrink-0 overflow-x-auto no-scrollbar">
          <div className="flex">
            <button 
              onClick={() => setActiveTab('code')}
              className={`px-5 py-3.5 text-xs font-bold font-mono tracking-wider flex items-center gap-2 transition-all border-r border-[var(--color-border-subtle)] ${
                activeTab === 'code' 
                  ? 'bg-[var(--color-bg-base)] text-blue-400 border-t-2 border-t-blue-500 shadow-md' 
                  : 'text-[var(--color-text-muted)] hover:bg-[var(--color-surface-card)]'
              }`}
            >
              <FileCode2 className="w-4 h-4" />
              <span>{selectedFile}</span>
            </button>
            <button 
              onClick={() => setActiveTab('browser')}
              className={`px-5 py-3.5 text-xs font-bold font-mono tracking-wider flex items-center gap-2 transition-all border-r border-[var(--color-border-subtle)] ${
                activeTab === 'browser' 
                  ? 'bg-[var(--color-bg-base)] text-[var(--color-accent-cyan)] border-t-2 border-t-[var(--color-accent-cyan)] shadow-md' 
                  : 'text-[var(--color-text-muted)] hover:bg-[var(--color-surface-card)]'
              }`}
            >
              <Globe className="w-4 h-4" />
              <span>Web Preview</span>
            </button>
          </div>
          
          <div className="px-4 flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 pulsing-ring shrink-0"></span>
            <span className="text-[10px] font-bold font-mono text-[var(--color-text-muted)] tracking-wider">DEV SERVER ONLINE</span>
          </div>
        </div>

        {/* Viewport Content */}
        <div className="flex-1 relative overflow-hidden flex flex-col">
          {activeTab === 'code' ? (
            <div className="flex-1 p-6 font-mono text-[12.5px] text-gray-200 overflow-y-auto whitespace-pre bg-[var(--color-bg-base)] leading-relaxed selection:bg-blue-500/30">
              <code className="block leading-relaxed">{currentCode}</code>
            </div>
          ) : (
            <div className="flex-1 flex flex-col relative bg-[#1c1c24]">
              {/* Premium Browser URL bar */}
              <div className="h-12 bg-[var(--color-surface-panel)] border-b border-[var(--color-border-subtle)] flex items-center px-4 gap-3 shrink-0">
                <div className="flex gap-1.5 shrink-0">
                  <span className="w-3 h-3 rounded-full bg-red-500/20 border border-red-500/30"></span>
                  <span className="w-3 h-3 rounded-full bg-yellow-500/20 border border-yellow-500/30"></span>
                  <span className="w-3 h-3 rounded-full bg-emerald-500/20 border border-emerald-500/30"></span>
                </div>
                <button 
                  onClick={handleRefresh}
                  className={`p-1 text-[var(--color-text-muted)] hover:text-white transition-colors rounded-md hover:bg-[var(--color-surface-card)] ${isRefreshing ? 'animate-spin' : ''}`}
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
                <div className="flex-1 bg-[var(--color-surface-input)] rounded-lg flex items-center px-4 py-1.5 border border-[var(--color-border-subtle)] text-[12px] font-mono text-[var(--color-text-muted)] shadow-inner">
                  <span className="text-emerald-400 mr-1.5 font-bold">https://</span>
                  <span className="text-gray-300">atom-live-app.local</span>
                </div>
              </div>
              <div className="flex-1 bg-[#15151c] relative overflow-hidden flex items-center justify-center p-8">
                <div className="max-w-md p-8 glass-panel border border-[var(--color-border-subtle)] rounded-2xl text-center space-y-4">
                  <Layers className="w-10 h-10 text-[var(--color-accent-cyan)] mx-auto animate-pulse" />
                  <div className="space-y-1">
                    <h3 className="text-sm font-bold text-white font-mono">AUTOMATED BROWSER</h3>
                    <p className="text-[11px] text-[var(--color-text-muted)] leading-relaxed">
                      Atom Live mounts active ports inside the isolated sandbox. Launch workflow creations or pipeline scripts to monitor E2E testing outputs dynamically here.
                    </p>
                  </div>
                  <div className="pt-2">
                    <button onClick={handleRefresh} className="px-4 py-2 bg-blue-600/10 hover:bg-blue-600/20 border border-blue-500/20 text-blue-400 text-xs font-bold font-mono rounded-xl transition-all select-none">
                      REFRESH VIEWER
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Drag-resizable Terminal */}
          {showTerminal && (
            <div className="h-64 border-t border-[var(--color-border-subtle)] bg-[var(--color-surface-panel)] flex flex-col shrink-0 z-10 glass-panel">
              <div className="h-10 border-b border-[var(--color-border-subtle)] flex items-center justify-between px-5">
                <div className="flex items-center gap-2">
                  <Terminal className="w-3.5 h-3.5 text-[var(--color-accent-cyan)]" />
                  <span className="text-[10px] font-bold font-mono text-[var(--color-text-muted)] uppercase tracking-wider">INTEGRATED TERMINAL</span>
                </div>
                <button 
                  onClick={() => setShowTerminal(false)} 
                  className="text-[var(--color-text-muted)] hover:text-white p-1 rounded hover:bg-[var(--color-surface-card)] transition-all"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                </button>
              </div>
              <div className="flex-1 relative bg-[var(--color-bg-base)] overflow-hidden">
                <TerminalView />
              </div>
            </div>
          )}

          {!showTerminal && (
            <button 
              onClick={() => setShowTerminal(true)}
              className="absolute bottom-5 right-5 z-20 bg-[var(--color-surface-input)] hover:bg-[var(--color-surface-card)] text-[var(--color-text-primary)] p-3 rounded-full shadow-lg border border-[var(--color-border-subtle)] transition-all duration-300 transform hover:scale-105"
              title="Open Terminal"
            >
              <Terminal className="w-4 h-4 text-blue-400" />
            </button>
          )}

        </div>
      </div>
    </div>
  );
}

function FileFolder({ name, defaultOpen, children }: { name: string, defaultOpen?: boolean, children?: React.ReactNode }) {
  const [isOpen, setIsOpen] = useState(defaultOpen || false);
  
  return (
    <div className="space-y-0.5">
      <div 
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 px-3 py-1.5 text-xs font-semibold cursor-pointer rounded-lg hover:bg-[var(--color-surface-card)] text-[var(--color-text-muted)] hover:text-white transition-colors"
      >
        <span className="text-gray-500">
          {isOpen ? <FolderOpen className="w-3.5 h-3.5 text-blue-400" /> : <Folder className="w-3.5 h-3.5 text-blue-500" />}
        </span>
        <span className="truncate">{name}</span>
      </div>
      {isOpen && children && (
        <div className="pl-4 border-l border-[var(--color-border-subtle)] ml-4 space-y-0.5">
          {children}
        </div>
      )}
    </div>
  );
}

function FileItem({ name, active, onClick }: { name: string, active?: boolean, onClick?: () => void }) {
  return (
    <div 
      onClick={onClick}
      className={`flex items-center gap-2 px-3 py-1.5 text-xs font-semibold cursor-pointer rounded-lg transition-all duration-200 select-none ${
        active 
          ? 'bg-blue-500/10 text-blue-400 border border-blue-500/15' 
          : 'text-[var(--color-text-muted)] hover:text-white hover:bg-[var(--color-surface-card)]'
      }`}
    >
      <FileCode2 className={`w-3.5 h-3.5 ${active ? 'text-blue-400' : 'text-gray-500'}`} />
      <span className="truncate">{name}</span>
    </div>
  );
}

import React, { useState, useRef, useEffect } from 'react';
import { 
  Send, Bot, User, ChevronDown, Plus, Trash2, 
  Sparkles, Command, Copy, RefreshCcw, FolderGit2,
  FileCode, Terminal, Zap, ShieldAlert, Cpu, Award
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import TextareaAutosize from 'react-textarea-autosize';

type Persona = 'raw' | 'orchestrator' | 'deep-research';
type Project = { id: string; name: string };

const preprocessMarkdown = (content: string) => {
  if (!content) return '';
  const codeBlockCount = (content.match(/```/g) || []).length;
  if (codeBlockCount % 2 !== 0) {
    return content + "\n```";
  }
  return content;
};

interface MemoryItem {
  key: string;
  value: string;
  category?: string;
}

interface ChatMessage {
  role: 'user' | 'ai' | 'assistant' | 'tool' | 'system';
  content: string;
  attachments?: string[];
  tool_calls?: unknown[];
  tool_call_id?: string;
  name?: string;
  isTest?: boolean;
}

export default function ChatInterface() {
  const [projects, setProjects] = useState<Project[]>([{ id: 'default', name: 'Select a project...' }]);
  const [messages, setMessages] = useState<ChatMessage[]>([
    { role: 'ai', content: '### SYSTEM READY.\nAll agent pipelines are active. Type a prompt below to begin vibe coding.' }
  ]);
  const [input, setInput] = useState('');
  const [persona, setPersona] = useState<Persona>('orchestrator');
  const [selectedProject, setSelectedProject] = useState<Project | null>(() => {
    try {
      const saved = localStorage.getItem('last_selected_project');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [isProjectsOpen, setIsProjectsOpen] = useState(false);
  const [isLoadingProjects, setIsLoadingProjects] = useState(false);
  const [isAttachOpen, setIsAttachOpen] = useState(false);
  const [projectMemory, setProjectMemory] = useState<MemoryItem[]>([]);
  const [isTyping, setIsTyping] = useState(false);
  const [pendingAttachments, setPendingAttachments] = useState<string[]>([]);
  const [isHistoryLoaded, setIsHistoryLoaded] = useState(false);
  const [autoScrollEnabled, setAutoScrollEnabled] = useState(true);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const chatContainerRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    textareaRef.current?.focus();
  }, []);

  const handleScroll = () => {
    if (!chatContainerRef.current) return;
    const { scrollTop, scrollHeight, clientHeight } = chatContainerRef.current;
    const isAtBottom = scrollHeight - scrollTop - clientHeight < 15;
    setAutoScrollEnabled(isAtBottom);
  };

  useEffect(() => {
    setIsLoadingProjects(true);
    fetch('/api/github/repos')
      .then(res => res.json())
      .then(data => {
        const fetchedProjects = [{ id: 'new', name: '+ New Project' }];
        if (data.repos && Array.isArray(data.repos)) {
          fetchedProjects.push(...data.repos.map((repo: { id: number; full_name: string }) => ({ id: repo.id.toString(), name: repo.full_name })));
        }
        setProjects(fetchedProjects);
        setSelectedProject(prev => {
          if (!prev) {
            const saved = localStorage.getItem('last_selected_project');
            if (saved) {
              try {
                const parsed = JSON.parse(saved);
                if (parsed && parsed.id) return parsed;
              } catch (e) {}
            }
            return fetchedProjects[0];
          }
          return prev;
        });
      })
      .catch(err => {
        console.error('Failed to fetch github repos from backend', err);
        setProjects([{ id: 'new', name: '+ New Project' }]);
        setSelectedProject(prev => prev || { id: 'new', name: '+ New Project' });
      })
      .finally(() => setIsLoadingProjects(false));
  }, []);

  useEffect(() => {
    if (selectedProject) {
      localStorage.setItem('last_selected_project', JSON.stringify(selectedProject));
      setIsHistoryLoaded(false);

      if (selectedProject.id !== 'new' && selectedProject.id !== 'default') {
        fetch(`/api/memory/${selectedProject.id}`)
          .then(r => r.json())
          .then(data => {
            if (data.memory) setProjectMemory(data.memory);
            else setProjectMemory([]);
          })
          .catch(() => setProjectMemory([]));
      } else {
        setProjectMemory([]);
      }

      const saved = localStorage.getItem(`chat_history_${selectedProject.id}`);
      if (saved) {
        try {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed) && parsed.length > 0) {
            setMessages(parsed);
          } else {
            setMessages([{ role: 'ai', content: '### SYSTEM READY.\nAll agent pipelines are active. Type a prompt below to begin vibe coding.' }]);
          }
        } catch (e) {
          setMessages([{ role: 'ai', content: '### SYSTEM READY.\nAll agent pipelines are active. Type a prompt below to begin vibe coding.' }]);
        }
      } else {
        setMessages([{ role: 'ai', content: '### SYSTEM READY.\nAll agent pipelines are active. Type a prompt below to begin vibe coding.' }]);
      }
      setIsHistoryLoaded(true);
    }
  }, [selectedProject]);

  useEffect(() => {
    if (selectedProject && isHistoryLoaded) {
      localStorage.setItem(`chat_history_${selectedProject.id}`, JSON.stringify(messages));
    }
    if (autoScrollEnabled) {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, selectedProject, isHistoryLoaded, autoScrollEnabled]);

  const handleSend = async (overrideText?: string) => {
    const textToSend = overrideText !== undefined ? overrideText : input;
    if (!textToSend.trim() && pendingAttachments.length === 0) return;
    
    setAutoScrollEnabled(true);
    
    const userMessage = { role: 'user' as const, content: textToSend, attachments: pendingAttachments.length > 0 ? [...pendingAttachments] : undefined };
    setMessages(prev => [...prev, userMessage]);
    setPendingAttachments([]);
    
    setInput('');
    setIsTyping(true);
    
    if (textToSend.trim().startsWith('/rollback')) {
      const hash = textToSend.trim().split(' ')[1] || 'HEAD~1';
      setMessages(prev => [...prev, { role: 'ai', content: `Initiating rollback to ${hash} on Contabo VPS...` }]);
      try {
         const response = await fetch('/api/vps/rollback', {
             method: 'POST',
             headers: { 'Content-Type': 'application/json' },
             body: JSON.stringify({ hash })
         });
         const data = await response.json();
         setMessages(prev => [...prev, { role: 'ai', content: data.message }]);
      } catch (err) {
         setMessages(prev => [...prev, { role: 'ai', content: 'Rollback failed to execute.' }]);
      }
      setIsTyping(false);
      return;
    }

    const memoryContext = projectMemory.length > 0 
      ? `\n=== PROJECT MEMORY (LONGTERM KNOWLEDGE) ===\n${projectMemory.map(m => `[${m.category}] ${m.key}: ${m.value}`).join('\n')}` 
      : '';

    const systemPrompt = {
      role: 'system',
      content: `You are a universal AI Development Architect and Orchestrator. 
Currently focused project context: ${selectedProject ? selectedProject.name : 'No specific project selected'}.${memoryContext}

CRITICAL: If a user asks you to build, create, or deploy a project, DO NOT attempt to write the files manually. If the request was not auto-routed, you should advise the user to use the exact phrasing "build project [idea]" or instruct them to use the pipeline directly.`
    };

    const currentMessages = [
      systemPrompt,
      ...messages.map(m => {
        let r = m.role;
        if (r === 'ai') r = 'assistant';
        return {
          role: r,
          content: m.content || null,
          tool_calls: m.tool_calls,
          tool_call_id: m.tool_call_id,
          name: m.name
        };
      }),
      { role: 'user', content: textToSend }
    ];
    
    let savedUrl = localStorage.getItem('ollamaUrl');
    let savedApiKey = localStorage.getItem('ollamaApiKey');

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          messages: currentMessages,
          persona,
          apiUrl: savedUrl,
          model: localStorage.getItem('ollamaModel') || 'deepseek-v4-flash',
          apiKey: savedApiKey,
          projectId: selectedProject?.id
        })
      });
      
      if (!response.ok) {
        let errMessage = `API Error: ${response.status} ${response.statusText}`;
        try {
          const errData = await response.json();
          if (errData.error) errMessage = errData.error;
        } catch (_) {
          try {
            const errText = await response.text();
            if (errText) errMessage = errText.trim();
          } catch (__) {}
        }
        throw new Error(errMessage);
      }

      if (!response.body) throw new Error("No response body");

      setIsTyping(false);

      setMessages(prev => [...prev, { role: 'ai', content: '' }]);

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';
        
        for (const rawLine of lines) {
          const line = rawLine.trim();
          if (!line || !line.startsWith('data: ')) continue;
          try {
            const data = JSON.parse(line.slice(6));
             if (data.finalState) {
               const newHistory = data.finalState.slice(1).map((m: { role: string; [key: string]: unknown }) => ({
                 ...m,
                 role: (m.role === 'assistant' ? 'ai' : m.role) as ChatMessage['role']
               }));
               setMessages(newHistory);
             } else if (data.reply || data.error) {
               setMessages(prev => {
                 const newMessages = [...prev];
                 const lastIndex = newMessages.length - 1;
                 if (newMessages[lastIndex].role === 'ai') {
                   newMessages[lastIndex] = { ...newMessages[lastIndex], content: newMessages[lastIndex].content + (data.reply || `\n\n**Error:** ${data.error}`) };
                 }
                 return newMessages;
               });
             }
          } catch(e) {}
        }
      }
    } catch (error: any) {
      setMessages(prev => [...prev, { role: 'ai', content: `**Error:** ${error.message || 'Connection failed. Could not reach backend.'}` }]);
      setIsTyping(false);
    }
  };

  const handleClearChat = () => {
    if (window.confirm('Are you sure you want to clear the chat history?')) {
      const initialMessage = { role: 'ai' as const, content: '### SYSTEM READY.\nAll agent pipelines are active. Type a prompt below to begin vibe coding.' };
      setMessages([initialMessage]);
      if (selectedProject) {
        localStorage.setItem(`chat_history_${selectedProject.id}`, JSON.stringify([initialMessage]));
      }
    }
  };

  const prompts = [
    { title: 'Create Next.js SaaS', value: 'build project a comprehensive modern Next.js SaaS dashboard application with auth and database' },
    { title: 'Create E-Commerce Hub', value: 'build project a robust e-commerce API server with products, inventory and stripe webhook' },
    { title: 'Audit Codebase', value: 'perform a complete codebase audit and identify bugs' }
  ];

  return (
    <div className="flex flex-col h-full bg-[var(--color-surface-panel)] text-[var(--color-text-primary)] relative overflow-hidden select-none">
      
      {/* Translucent Metadata Header */}
      <div className="flex items-center justify-between px-6 h-14 border-b border-[var(--color-border-subtle)] shrink-0 w-full transition-colors font-mono glass-panel z-10">
        <div className="flex items-center gap-2 overflow-hidden">
          <span className="text-[10px] text-[var(--color-accent-cyan)] font-extrabold tracking-widest glow-text-cyan">WORKSPACE:</span>
          <span className="text-xs text-[var(--color-text-primary)] font-semibold truncate leading-none">
            {selectedProject?.id === 'new' ? '//new-project' : `//${selectedProject?.name || 'idle'}`}
          </span>
        </div>
        <div className="flex items-center gap-4 shrink-0">
          <div className="relative">
            <button 
              onClick={() => setIsProjectsOpen(!isProjectsOpen)}
              className="text-[var(--color-text-muted)] hover:text-white transition-colors p-1.5 rounded-lg hover:bg-[var(--color-surface-card)]"
               title="Change Workspace Context"
            >
              <FolderGit2 className="w-4 h-4" />
            </button>
            <AnimatePresence>
              {isProjectsOpen && (
                <motion.div 
                  initial={{ opacity: 0, y: -5 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -5 }}
                  className="absolute top-10 right-0 mt-2 w-64 bg-[var(--color-surface-input)] border border-[var(--color-border-subtle)] rounded-xl shadow-2xl overflow-y-auto max-h-64 py-1 z-50 flex flex-col font-mono glass-panel"
                >
                  <div className="px-4 py-2 text-[9px] text-[var(--color-accent-cyan)] font-bold uppercase tracking-widest border-b border-[var(--color-border-subtle)]">WORKSPACES AVAILABLE</div>
                  {projects.map(proj => (
                    <button
                      key={proj.id}
                      onClick={() => { setSelectedProject(proj); setIsProjectsOpen(false); }}
                      className={`w-full text-left px-4 py-2.5 text-[11px] flex items-center gap-2 hover:bg-[var(--color-surface-card)] transition-colors truncate ${selectedProject?.id === proj.id ? 'text-blue-400 font-bold' : 'text-[var(--color-text-primary)]'}`}
                    >
                      {proj.name}
                    </button>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          <button 
             onClick={handleClearChat}
             className="text-[var(--color-text-muted)] hover:text-white transition-colors p-1.5 rounded-lg hover:bg-[var(--color-surface-card)]"
             title="Clear Timeline"
          >
            <RefreshCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
      
      {/* Chat Messages */}
      <div className="flex-1 flex overflow-hidden relative isolate">
        <div 
          ref={chatContainerRef}
          onScroll={handleScroll}
          onTouchStart={() => setAutoScrollEnabled(false)}
          onWheel={() => setAutoScrollEnabled(false)}
          className="flex-1 overflow-y-auto overflow-x-hidden px-6 py-6 space-y-6"
        >
          {messages.length === 1 && messages[0].content.includes('SYSTEM READY') && (
            <div className="flex flex-col items-center justify-center h-full max-w-md mx-auto text-center space-y-6 mt-12">
              <div className="p-4 bg-gradient-to-tr from-blue-600/10 to-cyan-500/10 border border-blue-500/20 rounded-2xl glow-border-blue relative">
                <Sparkles className="w-8 h-8 text-blue-400 animate-pulse" />
              </div>
              <div className="space-y-2">
                <h3 className="text-base font-bold text-white tracking-tight">Meet Atom, Your AI Vibe Coder</h3>
                <p className="text-xs text-[var(--color-text-muted)] leading-relaxed">
                  Scaffold complex full-stack web architectures, launch multi-agent software pipelines, deploy automatically, and trace builds.
                </p>
              </div>
              <div className="w-full space-y-2">
                <div className="text-[10px] text-[var(--color-accent-cyan)] font-extrabold uppercase tracking-widest text-left pl-1">VIBE START RECOMMENDATIONS</div>
                {prompts.map((p, idx) => (
                  <button
                    key={idx}
                    onClick={() => handleSend(p.value)}
                    className="w-full text-left px-4 py-3 bg-[var(--color-surface-input)] hover:bg-[var(--color-surface-card)] border border-[var(--color-border-subtle)] hover:border-blue-500/30 rounded-xl transition-all duration-300 flex items-center justify-between text-xs font-semibold text-gray-200 shadow-md group"
                  >
                    <span>{p.title}</span>
                    <ChevronDown className="w-4 h-4 text-gray-500 group-hover:text-blue-400 -rotate-90 transition-colors" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {!(messages.length === 1 && messages[0].content.includes('SYSTEM READY')) && messages.map((msg, i) => (
            <motion.div 
              key={i}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, ease: "easeOut" }}
              className={`flex gap-4 w-full py-4 rounded-xl px-4 min-w-0 transition-colors ${
                msg.role === 'user' 
                  ? 'bg-[var(--color-surface-card)] border border-[var(--color-border-subtle)]' 
                  : 'bg-transparent'
              }`}
            >
              {/* Minimal Avatar/Icon */}
              <div className="flex shrink-0">
                {msg.role === 'user' ? (
                  <div className="w-8 h-8 rounded-xl bg-blue-600/10 flex items-center justify-center border border-blue-500/20 text-blue-400 glow-border-blue">
                    <User className="w-4 h-4" />
                  </div>
                ) : (
                  <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-blue-600 to-cyan-400 flex items-center justify-center text-white shadow-md">
                    <Command className="w-4 h-4" />
                  </div>
                )}
              </div>
              
              <div className="flex flex-col w-full min-w-0 items-start space-y-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-white tracking-wide">
                    {msg.role === 'user' ? 'Developer' : 'Atom AI'}
                  </span>
                  {msg.role !== 'user' && (
                    <span className="px-1.5 py-0.5 bg-blue-500/10 text-blue-400 text-[9px] font-bold rounded border border-blue-500/20 tracking-widest uppercase">Agent</span>
                  )}
                </div>

                {msg.role === 'user' ? (
                  <div className="flex flex-col items-start gap-2 w-full">
                    {msg.content && <div className="text-copy-14 text-gray-100 leading-relaxed w-full whitespace-pre-wrap">{msg.content}</div>}
                  </div>
                ) : msg.role === 'tool' ? (
                  <details className="w-full relative min-w-0 bg-[var(--color-surface-input)] border border-[var(--color-border-subtle)] rounded-xl group overflow-hidden shadow-inner">
                     <summary className="flex items-center gap-2 px-4 py-2.5 text-[10px] font-mono text-[var(--color-text-muted)] uppercase tracking-widest cursor-pointer select-none hover:bg-[var(--color-surface-card)] outline-none">
                       <ChevronDown className="w-3.5 h-3.5 transition-transform duration-150 group-open:-rotate-180 text-blue-400" />
                       Action executed: {msg.name}
                     </summary>
                     <div className="px-4 pb-4 text-[11px] text-[var(--color-text-muted)] font-mono overflow-auto max-h-96 border-t border-[var(--color-border-subtle)]">
                        <pre className="mt-3 whitespace-pre-wrap break-all leading-relaxed">
                          {msg.content}
                        </pre>
                     </div>
                  </details>
                ) : (
                  <div className="w-full relative min-w-0">
                    <div className="text-copy-14 text-gray-200 prose prose-invert max-w-none break-words min-w-0 overflow-x-hidden prose-p:leading-relaxed prose-pre:bg-[var(--color-surface-input)] prose-pre:border prose-pre:border-[var(--color-border-subtle)] prose-a:text-blue-400">
                      <ReactMarkdown 
                        remarkPlugins={[remarkGfm]}
                        components={{
                          a: ({...props}) => <a {...props} target="_blank" rel="noopener noreferrer" className="break-all" />,
                          table: ({...props}) => <div className="w-full overflow-x-auto my-3"><table {...props} className="w-full border-collapse border border-[var(--color-border-subtle)] rounded-lg overflow-hidden" /></div>,
                          th: ({...props}) => <th {...props} className="px-4 py-2 bg-[var(--color-surface-input)] border border-[var(--color-border-subtle)] text-xs font-bold font-mono text-[var(--color-accent-cyan)]" />,
                          td: ({...props}) => <td {...props} className="px-4 py-2 border border-[var(--color-border-subtle)] text-xs font-mono" />,
                          pre: ({...props}) => <pre {...props} className="overflow-x-auto max-w-full p-4 bg-[var(--color-surface-input)] rounded-xl border border-[var(--color-border-subtle)] text-[12px] font-mono leading-relaxed" />,
                          code: ({ inline, ...props }: React.ComponentPropsWithoutRef<'code'> & { inline?: boolean }) => 
                            inline 
                              ? <code {...props} className="bg-[var(--color-surface-input)] px-1.5 py-0.5 rounded-md text-[12px] font-mono break-words border border-[var(--color-border-subtle)] text-blue-300" />
                              : <code {...props} className="text-[12px] font-mono break-normal" />
                        }}
                      >
                        {preprocessMarkdown(msg.content)}
                      </ReactMarkdown>
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          ))}

          {isTyping && (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex gap-4 w-full min-w-0 px-4"
            >
              <div className="w-8 h-8 rounded-xl bg-blue-500/10 flex items-center justify-center border border-blue-500/20 shrink-0 pulsing-ring">
                <Command className="w-4 h-4 text-blue-500" />
              </div>
              <div className="text-xs text-[var(--color-accent-cyan)] font-mono font-extrabold uppercase tracking-widest self-center ml-1 terminal-loader">
                VIBING WITH ATOM
              </div>
            </motion.div>
          )}
          <div ref={chatEndRef} className="h-4" />
        </div>
      </div>
      
      {/* Premium Command Input Console */}
      <div className="shrink-0 p-4 bg-[var(--color-surface-panel)] z-20 pb-safe border-t border-[var(--color-border-subtle)] glass-panel">
        <div className="max-w-3xl mx-auto flex flex-col relative rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-surface-input)] focus-within:border-[var(--color-border-focus)] focus-within:glow-border-blue transition-all duration-300 shadow-xl">
          
          <div className="flex px-2 min-h-[52px] items-center relative">
            <TextareaAutosize
              ref={textareaRef}
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && !e.shiftKey && (e.preventDefault(), handleSend())}
              minRows={1}
              maxRows={8}
              placeholder="Command Atom (e.g. build project dynamic react app)..."
              className="w-full bg-transparent border-none outline-none resize-none py-3 px-3 pr-12 text-sm font-mono text-[var(--color-text-primary)] placeholder-[var(--color-text-muted)] leading-relaxed self-center"
            />
            <button 
              onClick={() => handleSend()}
              disabled={!input.trim().length}
              className="absolute right-3 bottom-2 flex items-center justify-center p-2 rounded-xl transition-all duration-300 bg-blue-600/10 hover:bg-blue-600/30 text-blue-500 hover:text-blue-400 disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-[var(--color-text-muted)]"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
          
          <div className="flex items-center justify-between px-3 py-2 border-t border-[var(--color-border-subtle)] h-9 bg-[var(--color-surface-card)] rounded-b-2xl">
            <div className="flex items-center gap-1.5">
              <button 
                onClick={() => setPersona(persona === 'deep-research' ? 'orchestrator' : 'deep-research')}
                className={`flex items-center gap-1 px-2.5 py-1 text-[10px] font-bold uppercase tracking-widest text-[var(--color-text-muted)] hover:text-white transition-colors rounded-lg ${persona === 'deep-research' ? 'bg-blue-500/15 text-blue-400 border border-blue-500/25 glow-border-blue' : 'hover:bg-[var(--color-surface-input)]'}`}
                title="Deep Research Mode"
              >
                <Cpu className="w-3.5 h-3.5" />
                <span>{persona === 'deep-research' ? 'POWER MODE' : 'ECONOMY MODE'}</span>
              </button>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[9px] text-[var(--color-text-muted)] font-mono uppercase tracking-widest">Shift + Enter for new line</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

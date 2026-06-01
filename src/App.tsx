import React, { useState } from 'react';
import { 
  FolderGit2, TerminalSquare, MessageSquare, Play, 
  Settings, Bot, Search, LayoutGrid, 
  GitBranch, Activity, Menu, X, Network, Key, PanelRightClose, PanelRightOpen
} from 'lucide-react';
import { Group as PanelGroup, Panel, Separator as PanelResizeHandle } from "react-resizable-panels";
import { motion, AnimatePresence } from 'motion/react';
import ChatInterface from './components/ChatInterface.tsx';
import IDEWorkspace from './components/IDEWorkspace.tsx';
import Dashboard from './components/Dashboard.tsx';
import SettingsView from './components/SettingsView.tsx';
import TerminalView from './components/TerminalView.tsx';
import GitHubView from './components/GitHubView.tsx';
import RoadmapView from './components/RoadmapView.tsx';
import MonitoringView from './components/MonitoringView.tsx';
import SecretsView from './components/SecretsView.tsx';
import { SetupLoginScreen } from './components/SetupLoginScreen.tsx';

type TabName = 'dashboard' | 'ide' | 'settings' | 'github' | 'roadmap' | 'terminal' | 'monitoring' | 'secrets';

function App() {
  const [activeTab, setActiveTab] = useState<TabName>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [authStatus, setAuthStatus] = React.useState<'loading' | 'authenticated' | 'needs_login' | 'needs_setup'>('loading');
  const [isChatPanelOpen, setIsChatPanelOpen] = useState(true);
  
  const [isMobile, setIsMobile] = useState(false);

  React.useEffect(() => {
    window.onerror = (msg, src, line, col, err) => {
      console.error('Global:', msg, err);
    };
  }, []);

  React.useEffect(() => {
    const handleLocationChange = () => {
      const path = window.location.pathname.replace(/^\//, '');
      const validTabs = ['dashboard', 'ide', 'settings', 'github', 'roadmap', 'terminal', 'monitoring', 'secrets'];
      if (validTabs.includes(path)) {
        setActiveTab(path as TabName);
      } else if (path === '') {
        setActiveTab('dashboard');
      }
    };
    
    handleLocationChange(); // Sync initial page load path
    
    window.addEventListener('popstate', handleLocationChange);
    return () => window.removeEventListener('popstate', handleLocationChange);
  }, []);

  const navigateToTab = (tab: 'dashboard' | 'ide' | 'settings' | 'github' | 'roadmap' | 'terminal' | 'monitoring' | 'secrets') => {
    setActiveTab(tab);
    const path = tab === 'dashboard' ? '/' : `/${tab}`;
    if (window.location.pathname !== path) {
      window.history.pushState(null, '', path);
    }
  };

  React.useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 768);
    handleResize(); // initialize
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  React.useEffect(() => {
    checkAuth();
  }, []);

  const checkAuth = async () => {
    const key = localStorage.getItem('ATOM_API_KEY');
    if (!key) {
      // In a real app we'd query /api/auth/status without token to see if setup is needed
      setAuthStatus('needs_login');
      return;
    }
    try {
      const res = await fetch('/api/auth/status', {
        headers: { Authorization: `Bearer ${key}` }
      });
      if (res.ok) {
        setAuthStatus('authenticated');
      } else {
        setAuthStatus('needs_login');
      }
    } catch (e) {
      setAuthStatus('needs_login');
    }
  };

  if (authStatus === 'loading') {
    return (
      <div className="flex h-[100dvh] w-full bg-[var(--color-bg-base)] flex-col items-center justify-center">
        <div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  if (authStatus !== 'authenticated') {
    return <SetupLoginScreen needsSetup={authStatus === 'needs_setup'} onSuccess={() => setAuthStatus('authenticated')} />;
  }

  return (
    <div className="flex flex-col md:flex-row h-[100dvh] w-full bg-[var(--color-bg-base)] text-[var(--color-text-primary)] font-sans overflow-hidden">
      {/* Sidebar (Desktop) */}
      <aside className="hidden md:flex flex-col w-64 glass-panel border-r border-[var(--color-border-subtle)] py-6 z-20 shrink-0 select-none">
        <div className="px-6 mb-8 flex items-center justify-start gap-3">
          <div className="relative bg-gradient-to-tr from-blue-600 to-cyan-400 p-2 rounded-xl text-white shadow-lg glow-border-blue">
            <Bot className="w-5 h-5 pulsing-ring" />
            <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-emerald-500 border border-[var(--color-bg-base)] animate-pulse"></span>
          </div>
          <div className="flex flex-col">
            <h1 className="font-bold text-white text-base tracking-tight leading-none">Atom Live</h1>
            <span className="text-[10px] text-[var(--color-text-muted)] font-semibold mt-1 uppercase tracking-widest">Autonomous IDE</span>
          </div>
        </div>

        <nav className="flex-1 space-y-2 px-4">
          <NavItem 
            icon={<LayoutGrid className="w-4 h-4" />} 
            label="Dashboard" 
            active={activeTab === 'dashboard'} 
            onClick={() => navigateToTab('dashboard')} 
          />
          <NavItem 
            icon={<FolderGit2 className="w-4 h-4" />} 
            label="Workspace" 
            active={activeTab === 'ide'} 
            onClick={() => navigateToTab('ide')} 
          />
          <NavItem 
            icon={<Network className="w-4 h-4" />} 
            label="Roadmap" 
            active={activeTab === 'roadmap'} 
            onClick={() => navigateToTab('roadmap')} 
          />
          <NavItem 
            icon={<TerminalSquare className="w-4 h-4" />} 
            label="Terminal" 
            active={activeTab === 'terminal'}
            onClick={() => navigateToTab('terminal')}
          />
          <NavItem 
            icon={<GitBranch className="w-4 h-4" />} 
            label="GitHub" 
            active={activeTab === 'github'}
            onClick={() => navigateToTab('github')}
          />
          <NavItem 
            icon={<Activity className="w-4 h-4" />} 
            label="Monitoring" 
            active={activeTab === 'monitoring'}
            onClick={() => navigateToTab('monitoring')}
          />
          <NavItem 
            icon={<Key className="w-4 h-4" />} 
            label="Secrets" 
            active={activeTab === 'secrets'}
            onClick={() => navigateToTab('secrets')}
          />
        </nav>

        <div className="px-4 mb-4 mt-auto">
          <NavItem 
            icon={<Settings className="w-4 h-4" />} 
            label="Settings" 
            active={activeTab === 'settings'}
            onClick={() => navigateToTab('settings')}
          />
        </div>
      </aside>

      {/* Main Content Area utilizing react-resizable-panels */}
      <PanelGroup 
        orientation="horizontal" 
        className="flex-1 h-full w-full bg-[var(--color-bg-base)] overflow-hidden"
      >
        <Panel defaultSize={75} minSize={50} className="flex flex-col h-full relative">
          {/* Header toolbar */}
          <header className="h-14 bg-[var(--color-surface-panel)] md:bg-[var(--color-bg-base)] border-b border-[var(--color-border-subtle)] flex items-center justify-between px-4 shrink-0 z-10 transition-colors">
            <div className="flex items-center gap-3 w-full md:w-auto">
              <div className="md:hidden flex items-center justify-center text-blue-500 bg-blue-500/20 p-1.5 rounded-md mr-1">
                 <Bot className="w-5 h-5" />
              </div>
              
              <div className="flex bg-[var(--color-surface-input)] border border-[var(--color-border-subtle)] rounded-md px-3 py-1.5 text-sm items-center gap-2 text-[var(--color-text-muted)] focus-within:text-[var(--color-text-primary)] focus-within:ring-1 focus-within:border-[var(--color-border-focus)] transition-all h-9 flex-1 min-w-0">
                <Search className="w-4 h-4 shrink-0" />
                <input 
                  type="text" 
                  placeholder="Search..." 
                  className="bg-transparent border-none outline-none w-full text-sm text-[var(--color-text-primary)] placeholder-[var(--color-text-muted)] lg:w-48"
                />
              </div>
              
              <button 
                className="md:hidden p-2 text-gray-400 hover:text-white"
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              >
                {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            </div>
            
            <div className="hidden md:flex items-center gap-3">
              <button className="flex items-center gap-2 px-3 py-1.5 bg-blue-600/10 hover:bg-blue-600/20 text-blue-500 border border-blue-600/20 rounded-md text-sm font-medium transition-colors h-9">
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Run</span>
              </button>
              <button 
                onClick={() => setIsChatPanelOpen(!isChatPanelOpen)}
                className="flex items-center justify-center h-9 w-9 border border-[var(--color-border-subtle)] rounded-md text-[var(--color-text-muted)] hover:text-white hover:bg-[var(--color-surface-panel)] transition-colors custom-focus"
                title="Toggle AI Agent Panel"
              >
                {isChatPanelOpen ? <PanelRightClose className="w-4 h-4" /> : <PanelRightOpen className="w-4 h-4 text-blue-400" />}
              </button>
            </div>
          </header>

          {/* Dynamic View */}
          <div className="flex-1 overflow-hidden relative flex flex-col pb-[72px] md:pb-0">
            {activeTab === 'dashboard' && <Dashboard />}
            {activeTab === 'ide' && <IDEWorkspace />}
            {activeTab === 'roadmap' && <RoadmapView />}
            {activeTab === 'terminal' && <TerminalView />}
            {activeTab === 'monitoring' && <MonitoringView />}
            {activeTab === 'secrets' && <SecretsView workspaceId={1} />}
            {activeTab === 'settings' && <SettingsView />}
            {activeTab === 'github' && <GitHubView />}

            {/* Mobile Overlay Menu */}
            {mobileMenuOpen && (
              <div className="absolute inset-x-0 bottom-0 top-14 bg-black/90 backdrop-blur-sm z-50 p-4 pb-[72px] md:hidden flex flex-col space-y-2 overflow-y-auto">
                 <NavItem icon={<TerminalSquare className="w-5 h-5" />} label="Terminal" active={activeTab === 'terminal'} onClick={() => { navigateToTab('terminal'); setMobileMenuOpen(false); setIsChatPanelOpen(false); }} />
                 <NavItem icon={<GitBranch className="w-5 h-5" />} label="GitHub" active={activeTab === 'github'} onClick={() => { navigateToTab('github'); setMobileMenuOpen(false); setIsChatPanelOpen(false); }} />
                 <NavItem icon={<Activity className="w-5 h-5" />} label="Monitoring" active={activeTab === 'monitoring'} onClick={() => { navigateToTab('monitoring'); setMobileMenuOpen(false); setIsChatPanelOpen(false); }} />
                 <NavItem icon={<Key className="w-5 h-5" />} label="Secrets" active={activeTab === 'secrets'} onClick={() => { navigateToTab('secrets'); setMobileMenuOpen(false); setIsChatPanelOpen(false); }} />
                 <div className="mt-auto">
                   <NavItem 
                     icon={<Settings className="w-5 h-5" />} 
                     label="Settings" 
                     active={activeTab === 'settings'}
                     onClick={() => { navigateToTab('settings'); setMobileMenuOpen(false); setIsChatPanelOpen(false); }}
                   />
                 </div>
              </div>
            )}
          </div>
        </Panel>

        {/* The 1px Clinical Resize Handle */}
        {!isMobile && isChatPanelOpen && (
          <PanelResizeHandle className="w-[1px] bg-[var(--color-border-subtle)] hover:bg-[var(--color-border-focus)] transition-colors duration-[var(--default-transition-duration)] ease-[var(--ease-clinical)] cursor-col-resize z-50 relative" />
        )}

        {/* AI Agent Chat Docked Sidebar (Desktop) */}
        {!isMobile && isChatPanelOpen && (
          <Panel 
            defaultSize={25} 
            minSize={15} 
            maxSize={40} 
            collapsible={true}
            className="flex flex-col h-full bg-[var(--color-surface-panel)]"
          >
            <ChatInterface />
          </Panel>
        )}
      </PanelGroup>

      {/* AI Agent Chat Drawer (Mobile Shattered Layout) */}
      <AnimatePresence>
        {isMobile && isChatPanelOpen && (
          <motion.div 
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ duration: 0.25, ease: [0.3, 0, 0, 1] }} /* clinical ease curve */
            className="fixed inset-0 top-14 z-40 bg-[var(--color-bg-base)] pb-[72px] flex flex-col border-t border-[var(--color-border-subtle)]"
          >
            <ChatInterface />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Bottom Nav (Mobile) */}
      <nav className="md:hidden fixed bottom-0 w-full bg-black/95 backdrop-blur-lg border-t border-[var(--color-border-subtle)] flex items-center justify-around p-2 z-50 pb-safe">
        <MobileNavItem 
          icon={<LayoutGrid className="w-5 h-5" />} 
          label="Dash" 
          active={activeTab === 'dashboard' && !isChatPanelOpen} 
          onClick={() => { navigateToTab('dashboard'); setIsChatPanelOpen(false); setMobileMenuOpen(false); }} 
        />
        <MobileNavItem 
          icon={<FolderGit2 className="w-5 h-5" />} 
          label="Code" 
          active={activeTab === 'ide' && !isChatPanelOpen} 
          onClick={() => { navigateToTab('ide'); setIsChatPanelOpen(false); setMobileMenuOpen(false); }} 
        />
        <MobileNavItem 
          icon={<MessageSquare className="w-5 h-5" />} 
          label="AI" 
          active={isChatPanelOpen} 
          onClick={() => { setIsChatPanelOpen(true); setMobileMenuOpen(false); }} 
        />
      </nav>
    </div>
  );
}

function NavItem({ icon, label, active, onClick }: { icon: React.ReactNode, label: string, active?: boolean, onClick?: () => void }) {
  return (
    <div 
      onClick={onClick}
      className={`group relative flex items-center gap-3 px-4 py-2.5 rounded-xl cursor-pointer transition-all duration-300 select-none ${
        active 
          ? 'bg-[var(--color-surface-input)] text-white border border-blue-500/10 glow-border-blue' 
          : 'text-[var(--color-text-muted)] hover:bg-[var(--color-surface-card)] hover:text-white'
      }`}
    >
      {active && (
        <span className="absolute left-0 w-[3px] h-5 rounded-r bg-blue-500" />
      )}
      <span className={`transition-all duration-300 ${active ? 'text-blue-400 scale-110' : 'group-hover:scale-110'}`}>{icon}</span>
      <span className="text-sm font-semibold tracking-wide">{label}</span>
    </div>
  );
}

function MobileNavItem({ icon, label, active, onClick }: { icon: React.ReactNode, label: string, active?: boolean, onClick?: () => void }) {
  return (
    <div 
      onClick={onClick}
      className={`flex flex-col items-center justify-center gap-1 p-2 rounded-xl cursor-pointer transition-all duration-300 min-w-[64px] min-h-[44px] ${
        active ? 'text-blue-400 scale-105' : 'text-gray-500 hover:text-gray-300'
      }`}
    >
      <span className="transition-transform duration-300">{icon}</span>
      <span className="text-[10px] font-bold tracking-wider">{label}</span>
    </div>
  );
}

class ErrorBoundary extends React.Component<{ children: React.ReactNode, fallback: React.ReactNode }, { hasError: boolean }> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  componentDidCatch(error: any, errorInfo: any) {
    console.error("ErrorBoundary caught an error:", error, errorInfo);
  }
  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

export default function AppWithErrorBoundary() {
  return (
    <ErrorBoundary fallback={<div className="flex h-screen items-center justify-center bg-black text-red-500 font-mono text-center p-6"><p>Something broke in Atom Live App. Check browser console logs.</p></div>}>
      <App />
    </ErrorBoundary>
  );
}

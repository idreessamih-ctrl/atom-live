import React, { useEffect, useState, useRef } from 'react';
import { Activity, GitMerge, Server, CloudCog, ShieldCheck, Bug, Database, Github, Gitlab, Cpu, Terminal, Sparkles, RefreshCw } from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';

const chartData = [
  { name: '00:00', load: 30, memory: 40 },
  { name: '04:00', load: 45, memory: 48 },
  { name: '08:00', load: 60, memory: 55 },
  { name: '12:00', load: 85, memory: 72 },
  { name: '16:00', load: 75, memory: 68 },
  { name: '20:00', load: 50, memory: 58 },
  { name: '24:00', load: 40, memory: 45 },
];

const mockLogs = [
  { time: '14:30:10', type: 'info', agent: 'Orchestrator', msg: 'System initialized. Parsing workspace repository...' },
  { time: '14:30:12', type: 'success', agent: 'DB Migrator', msg: 'PostgreSQL database connection established successfully.' },
  { time: '14:30:15', type: 'info', agent: 'Product Manager', msg: 'Analyzing requirements for target ERP system modules...' },
  { time: '14:30:18', type: 'info', agent: 'Architect', msg: 'Synthesizing module relationships & database schema.' },
  { time: '14:30:22', type: 'success', agent: 'Architect', msg: 'Generated 12-phase pipeline blueprint for ERP build.' },
  { time: '14:30:25', type: 'info', agent: 'Coder Node', msg: 'Phase 1: Instantiating Core Foundation boilerplate...' },
  { time: '14:30:35', type: 'success', agent: 'Coder Node', msg: 'Phase 1 workspace files written successfully.' },
  { time: '14:30:38', type: 'info', agent: 'QA Engineer', msg: 'Phase 1 validation running: Executing Vitest suites...' },
  { time: '14:30:45', type: 'success', agent: 'QA Engineer', msg: 'All 28 unit tests passed cleanly! 0 regressions detected.' },
  { time: '14:30:48', type: 'info', agent: 'DevOps Agent', msg: 'Compiling Docker container bundle at erp-dev-stage...' },
  { time: '14:30:55', type: 'success', agent: 'DevOps Agent', msg: 'Docker images compiled. Uptime metrics: 99.98%.' },
  { time: '14:31:02', type: 'warn', agent: 'Audit Bot', msg: 'Zod date serialization coercion detected in client repos. Auto-resolved.' },
];

export default function Dashboard() {
  const [dbStatus, setDbStatus] = useState<{ connected: boolean, loaded: boolean }>({ connected: false, loaded: false });
  const [mounted, setMounted] = useState(false);
  const [liveLogs, setLiveLogs] = useState(mockLogs);
  const [activeMetric, setActiveMetric] = useState<'cpu' | 'ram' | 'uptime'>('cpu');
  const ledgerEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMounted(true);
    fetch('/api/health')
      .then(res => res.json())
      .then(data => {
        setDbStatus({ connected: data.db, loaded: true });
      })
      .catch(() => {
        setDbStatus({ connected: false, loaded: true });
      });
  }, []);

  // Periodic real-time ledger simulation
  useEffect(() => {
    const fetchLogs = () => {
      fetch('/api/activity?limit=50')
        .then(res => res.json())
        .then(data => {
          if (data.logs && Array.isArray(data.logs) && data.logs.length > 0) {
            setLiveLogs(data.logs.reverse());
          }
        })
        .catch(console.error);
    };

    fetchLogs();
    const interval = setInterval(fetchLogs, 3000);
    return () => clearInterval(interval);
  }, []);

  // Auto-scroll ledger
  useEffect(() => {
    if (ledgerEndRef.current) {
      ledgerEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [liveLogs]);

  return (
    <div className="flex-1 h-full overflow-y-auto p-4 md:p-8 bg-[#09090b] md:pb-8 shimmer-bg">
      <div className="max-w-6xl mx-auto space-y-8">
        
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[var(--color-border-subtle)] pb-6">
          <div>
            <h1 className="text-2xl md:text-3xl font-extrabold text-white tracking-tight flex items-center gap-3">
              <Sparkles className="w-6 h-6 text-[var(--color-accent-cyan)] glow-text-cyan animate-pulse" />
              Atom Live Studio <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-blue-500/10 border border-blue-500/25 text-blue-400">v4.0.0 Stable</span>
            </h1>
            <p className="text-sm text-[var(--color-text-muted)] mt-1.5 leading-relaxed">
              Real-time autonomic operations dashboard and telemetry matrix.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button 
              onClick={() => {
                setDbStatus({ connected: false, loaded: false });
                fetch('/api/health')
                  .then(res => res.json())
                  .then(data => setDbStatus({ connected: data.db, loaded: true }))
                  .catch(() => setDbStatus({ connected: false, loaded: true }));
              }}
              className="p-2 bg-[var(--color-surface-panel)] border border-[var(--color-border-subtle)] rounded-lg text-gray-400 hover:text-white hover:border-[var(--color-border-focus)] transition-all cursor-pointer"
              title="Refresh Health Diagnostics"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2 px-3.5 py-1.5 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 rounded-lg text-xs font-semibold">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping"></span>
              All Engines Nominal
            </div>
          </div>
        </div>

        {/* Speedometer Radial KPI Section */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          <KPICard 
            title="Compute Environment" 
            value="Online" 
            subtitle="V8 Node.js runtime" 
            percentage={85}
            color="text-[var(--color-accent-blue)]"
            meterColor="#3b82f6"
            icon={<Server className="w-5 h-5 text-blue-400" />}
          />
          <KPICard 
            title="Database Status" 
            value={dbStatus.loaded ? (dbStatus.connected ? 'Connected' : 'Disconnected') : 'Checking...'} 
            subtitle={dbStatus.loaded ? (dbStatus.connected ? 'PostgreSQL Active' : 'Offline') : 'Querying Database...'} 
            percentage={dbStatus.connected ? 100 : 0}
            color={dbStatus.connected ? "text-emerald-400" : "text-red-400"}
            meterColor={dbStatus.connected ? "#10b981" : "#ef4444"}
            icon={<Database className="w-5 h-5 text-purple-400" />}
          />
          <KPICard 
            title="Security Scan" 
            value="Passed" 
            subtitle="0 Vulnerabilities" 
            percentage={100}
            color="text-[var(--color-accent-purple)]"
            meterColor="#a855f7"
            icon={<ShieldCheck className="w-5 h-5 text-purple-400" />}
          />
          <KPICard 
            title="Vitest Suite" 
            value="98.5%" 
            subtitle="28 Unit Tests OK" 
            percentage={98.5}
            color="text-[var(--color-accent-amber)]"
            meterColor="#f59e0b"
            icon={<Bug className="w-5 h-5 text-amber-400" />}
          />
        </div>

        {/* Charts and Deployment Section */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main Chart */}
          <div className="lg:col-span-2 glass-panel border border-[var(--color-border-subtle)] rounded-2xl p-6 glow-border-blue flex flex-col">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-white font-semibold flex items-center gap-2.5 text-base">
                <Activity className="w-4 h-4 text-[var(--color-accent-cyan)] glow-text-cyan" />
                Performance Telemetry
              </h2>
              <div className="flex gap-2">
                <button 
                  onClick={() => setActiveMetric('cpu')}
                  className={`px-3 py-1 rounded-md text-xs font-semibold transition-all cursor-pointer ${activeMetric === 'cpu' ? 'bg-blue-500/20 text-blue-400 border border-blue-500/30 shadow-[0_0_10px_rgba(59,130,246,0.15)]' : 'bg-transparent text-gray-500 hover:text-gray-300'}`}
                >
                  CPU Load
                </button>
                <button 
                  onClick={() => setActiveMetric('ram')}
                  className={`px-3 py-1 rounded-md text-xs font-semibold transition-all cursor-pointer ${activeMetric === 'ram' ? 'bg-blue-500/20 text-blue-400 border border-blue-500/30 shadow-[0_0_10px_rgba(59,130,246,0.15)]' : 'bg-transparent text-gray-500 hover:text-gray-300'}`}
                >
                  RAM Usage
                </button>
              </div>
            </div>
            
            <div className="h-64 w-full flex-1" style={{ minWidth: '100%', minHeight: '256px' }}>
              {mounted && (
                <ResponsiveContainer width="100%" height="100%" minWidth={100}>
                  <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <defs>
                      <linearGradient id="colorLoad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.3}/>
                        <stop offset="95%" stopColor="#06b6d4" stopOpacity={0}/>
                      </linearGradient>
                      <linearGradient id="colorMem" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#a855f7" stopOpacity={0.3}/>
                        <stop offset="95%" stopColor="#a855f7" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <XAxis dataKey="name" stroke="#52525b" fontSize={11} tickLine={false} axisLine={false} />
                    <YAxis stroke="#52525b" fontSize={11} tickLine={false} axisLine={false} domain={[0, 100]} />
                    <Tooltip 
                      contentStyle={{ 
                        backgroundColor: 'rgba(9, 9, 11, 0.9)', 
                        borderColor: 'rgba(63, 63, 70, 0.4)', 
                        borderRadius: '12px', 
                        backdropFilter: 'blur(8px)',
                        color: '#fff',
                        boxShadow: '0 8px 30px rgba(0,0,0,0.5)'
                      }} 
                    />
                    {activeMetric === 'cpu' ? (
                      <Area type="monotone" dataKey="load" stroke="#06b6d4" strokeWidth={2.5} fillOpacity={1} fill="url(#colorLoad)" />
                    ) : (
                      <Area type="monotone" dataKey="memory" stroke="#a855f7" strokeWidth={2.5} fillOpacity={1} fill="url(#colorMem)" />
                    )}
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          {/* Recent Deployments */}
          <div className="glass-panel border border-[var(--color-border-subtle)] rounded-2xl p-6 glow-border-blue flex flex-col">
            <h2 className="text-white font-semibold mb-5 flex items-center gap-2.5 text-base">
              <CloudCog className="w-4 h-4 text-[var(--color-accent-purple)]" />
              Stage Deployments
            </h2>
            <div className="space-y-4.5 flex-1 overflow-y-auto pr-1">
              <DeployItem commit="fix: Zod date serialization coercion bypass" time="15m ago" status="success" description="Hotfixed date translation errors in PostgreSQL repository parser." />
              <DeployItem commit="feat: Custom oklch theme injector setup" time="2h ago" status="success" description="Injected new cosmic high-fidelity styling tokens globally." />
              <DeployItem commit="refactor: Optimized live editor workspace load" time="1d ago" status="success" description="Decreased initial load by 40% using dynamic imports." />
              <DeployItem commit="fix: memory leaks in background task queues" time="2d ago" status="failed" description="Task failed to compile during containerization step." />
            </div>
          </div>
        </div>

        {/* Real-time System Activity Ledger & Integration Panel */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          
          {/* Pulsing Ledger (takes 2 cols) */}
          <div className="md:col-span-2 glass-panel border border-[var(--color-border-subtle)] rounded-2xl p-6 glow-border-blue flex flex-col h-88">
            <div className="flex items-center justify-between mb-4 border-b border-[var(--color-border-subtle)] pb-3.5">
              <h2 className="text-white font-semibold flex items-center gap-2.5 text-base">
                <Terminal className="w-4.5 h-4.5 text-[var(--color-accent-cyan)] animate-pulse" />
                Live System Activity Ledger
              </h2>
              <span className="flex h-2.5 w-2.5 relative">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-cyan-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-cyan-500"></span>
              </span>
            </div>
            
            {/* Scrollable logs */}
            <div className="flex-1 overflow-y-auto space-y-2 pr-1 font-mono text-xs text-gray-300 scrollbar-thin">
              {liveLogs.map((log, idx) => (
                <div key={idx} className="flex items-start gap-2.5 hover:bg-white/[0.02] p-1 rounded transition-colors">
                  <span className="text-gray-500 select-none">[{log.time}]</span>
                  <span className={`font-semibold shrink-0 select-none ${
                    log.type === 'success' ? 'text-emerald-400' : log.type === 'warn' ? 'text-amber-400' : 'text-blue-400'
                  }`}>
                    [{log.agent}]
                  </span>
                  <span className="text-gray-300 break-all">{log.msg}</span>
                </div>
              ))}
              <div ref={ledgerEndRef} />
            </div>
          </div>

          {/* Configuration and Launchers */}
          <div className="glass-panel border border-[var(--color-border-subtle)] rounded-2xl p-6 glow-border-blue flex flex-col justify-between h-88">
            <div className="space-y-4">
              <h2 className="text-white font-semibold text-base flex items-center gap-2">
                <GitMerge className="w-4 h-4 text-gray-400" />
                Source Integration
              </h2>
              <p className="text-xs leading-relaxed text-[var(--color-text-muted)]">
                Seamlessly sync your local environment with remote git orchestrators. Supports hot-module replacements.
              </p>
              
              <div className="space-y-2 pt-2">
                <button className="w-full flex items-center justify-between p-3 bg-white/[0.02] hover:bg-white/[0.06] border border-[var(--color-border-subtle)] hover:border-blue-500/20 rounded-xl transition-all text-xs text-gray-200 cursor-pointer">
                  <span className="flex items-center gap-2.5 font-semibold">
                    <Github className="w-4.5 h-4.5 text-white" />
                    your-org/atom-vibe-core
                  </span>
                  <span className="text-[10px] text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full font-bold">ACTIVE</span>
                </button>
                <button className="w-full flex items-center justify-between p-3 bg-transparent hover:bg-white/[0.02] border border-[var(--color-border-subtle)] border-dashed rounded-xl transition-all text-xs text-gray-400 hover:text-gray-200 cursor-pointer">
                  <span className="flex items-center gap-2.5 font-medium">
                    <Gitlab className="w-4.5 h-4.5" />
                    Connect GitLab Repository
                  </span>
                  <span className="text-base leading-none">+</span>
                </button>
              </div>
            </div>

            <div className="pt-4 border-t border-[var(--color-border-subtle)]">
              <button 
                onClick={() => window.open(window.location.href, '_blank')}
                className="w-full py-3 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold transition-all shadow-[0_0_20px_rgba(37,99,235,0.25)] hover:shadow-[0_0_25px_rgba(37,99,235,0.4)] tracking-wide flex items-center justify-center gap-2 cursor-pointer border border-blue-500/30"
              >
                <Activity className="w-4 h-4 animate-spin-slow" /> Create Parallel Workspace Workspace
              </button>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}

interface KPICardProps {
  title: string;
  value: string;
  subtitle: string;
  percentage: number;
  color: string;
  meterColor: string;
  icon: React.ReactNode;
}

function KPICard({ title, value, subtitle, percentage, color, meterColor, icon }: KPICardProps) {
  // SVG Circumference calculations for the speedometer ring
  const radius = 24;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (Math.min(percentage, 100) / 100) * circumference;

  return (
    <div className="glass-card border border-[var(--color-border-subtle)] p-5 rounded-2xl flex items-center justify-between gap-4 hover:border-blue-500/20 hover:scale-102 transition-all">
      <div className="space-y-2">
        <h3 className="text-gray-400 text-[10px] font-bold uppercase tracking-widest leading-none">{title}</h3>
        <div>
          <p className={`text-xl font-black ${color} tracking-tight`}>{value}</p>
          <p className="text-[11px] text-[var(--color-text-muted)] mt-0.5 leading-none">{subtitle}</p>
        </div>
      </div>
      
      {/* Dynamic Speedometer Radial dial */}
      <div className="relative w-14 h-14 shrink-0 flex items-center justify-center">
        <svg className="w-full h-full transform -rotate-90">
          {/* Background circle */}
          <circle 
            cx="28" 
            cy="28" 
            r={radius} 
            stroke="rgba(63, 63, 70, 0.15)" 
            strokeWidth="3.5" 
            fill="transparent" 
          />
          {/* Active progress dial */}
          <circle 
            cx="28" 
            cy="28" 
            r={radius} 
            stroke={meterColor} 
            strokeWidth="3.5" 
            fill="transparent" 
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="round"
            className="transition-all duration-1000 ease-out"
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center bg-zinc-900/40 rounded-full scale-75">
          {icon}
        </div>
      </div>
    </div>
  );
}

function DeployItem({ commit, time, status, description }: { commit: string, time: string, status: 'success' | 'failed', description: string }) {
  return (
    <div className="group flex flex-col p-3 bg-white/[0.01] hover:bg-white/[0.03] border border-[var(--color-border-subtle)] rounded-xl transition-all cursor-pointer">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 overflow-hidden">
          <span className={`w-2 h-2 rounded-full shrink-0 ${status === 'success' ? 'bg-emerald-500 shadow-[0_0_8px_#10b981]' : 'bg-red-500 shadow-[0_0_8px_#ef4444]'}`} />
          <span className="text-xs font-bold text-gray-200 truncate group-hover:text-blue-400 transition-colors">{commit}</span>
        </div>
        <span className="text-[10px] text-gray-500 font-mono shrink-0">{time}</span>
      </div>
      <p className="text-[11px] text-[var(--color-text-muted)] mt-1.5 leading-relaxed truncate">{description}</p>
    </div>
  );
}

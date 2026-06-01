import React, { useEffect, useState } from 'react';
import { Activity, Server, Cpu, HardDrive, Clock, RefreshCw, AlertTriangle, Bell, Plus, Trash2, Bot, Sparkles, ShieldCheck, Terminal, Layers } from 'lucide-react';

interface Process { name: string; pid: number; status: string; memory: number; cpu: number; }
interface VpsMetrics { cpu: string; memory: string; disk: string; uptime: string; processes: Process[]; timestamp: string; }
interface AlertRule { id: number; metric: string; operator: string; threshold: number; label: string; }

interface Workflow {
  id: number;
  title: string;
  status: string;
  current_phase: number;
  total_phases: number;
}

interface Phase {
  id: number;
  phase_number: number;
  phase_name: string;
  phase_description: string;
  status: 'pending' | 'running' | 'done' | 'failed' | 'awaiting_approval';
  agent_name: string | null;
}

interface AgentNode {
  id: string;
  name: string;
  role: string;
  x: number;
  y: number;
  phaseNumber: number; // mapped workflow phase
  model: string;
  status: 'idle' | 'processing' | 'completed' | 'failed';
  color: string;
  glowColor: string;
}

export default function MonitoringView() {
  const [activeTab, setActiveTab] = useState<'canvas' | 'sre'>('canvas');
  
  // VPS states (Tab 2)
  const [metrics, setMetrics] = useState<VpsMetrics | null>(null);
  const [logs, setLogs] = useState<string[]>([]);
  const [vpsError, setVpsError] = useState('');
  const [vpsLoading, setVpsLoading] = useState(true);
  const [vpsLastUpdated, setVpsLastUpdated] = useState('');
  const [selectedService, setSelectedService] = useState('atom');
  const [alertRules, setAlertRules] = useState<AlertRule[]>([]);
  const [newRule, setNewRule] = useState({ metric: 'cpu', operator: '>', threshold: 80, label: '' });
  const [showAddAlert, setShowAddAlert] = useState(false);
  const [addingAlert, setAddingAlert] = useState(false);
  const [vpsConfigured, setVpsConfigured] = useState<boolean | null>(null);

  // Workflow states (Tab 1)
  const [workflows, setWorkflows] = useState<Workflow[]>([]);
  const [activeWorkflowId, setActiveWorkflowId] = useState<number | null>(null);
  const [phases, setPhases] = useState<Phase[]>([]);
  const [hoveredAgent, setHoveredAgent] = useState<string | null>(null);
  const [pulseTriggered, setPulseTriggered] = useState(false);

  // Base list of 11 core pipeline agents
  const initialAgents: AgentNode[] = [
    { id: 'orchestrator', name: 'System Orchestrator', role: 'Main Core Core Coordinator', x: 490, y: 155, phaseNumber: 0, model: 'Gemini 1.5 Pro', status: 'idle', color: 'text-blue-400', glowColor: 'rgba(59, 130, 246, 0.4)' },
    
    { id: 'pm', name: 'Product Manager', role: 'Spec & Reqs Synthesizer', x: 50, y: 40, phaseNumber: 1, model: 'Gemini 1.5 Flash', status: 'idle', color: 'text-cyan-400', glowColor: 'rgba(6, 182, 212, 0.3)' },
    { id: 'designer', name: 'UI/UX Designer', role: 'Viewport Mockup Synthesizer', x: 50, y: 250, phaseNumber: 2, model: 'Gemini 1.5 Flash', status: 'idle', color: 'text-pink-400', glowColor: 'rgba(236, 72, 153, 0.3)' },
    
    { id: 'architect', name: 'System Architect', role: 'Boilerplate & Core Designer', x: 270, y: 40, phaseNumber: 3, model: 'Gemini 1.5 Pro', status: 'idle', color: 'text-purple-400', glowColor: 'rgba(168, 85, 247, 0.3)' },
    { id: 'db_eng', name: 'Database Engineer', role: 'Postgres Schema Compiler', x: 270, y: 250, phaseNumber: 4, model: 'Gemini 1.5 Pro', status: 'idle', color: 'text-indigo-400', glowColor: 'rgba(99, 102, 241, 0.3)' },
    
    { id: 'coder', name: 'Core Coder Node', role: 'TypeScript Boilerplate Generator', x: 710, y: 40, phaseNumber: 5, model: 'Gemini 1.5 Pro', status: 'idle', color: 'text-emerald-400', glowColor: 'rgba(16, 185, 129, 0.3)' },
    { id: 'refactor', name: 'Code Refactorer', role: 'Dry Principles Validator', x: 710, y: 250, phaseNumber: 7, model: 'Gemini 1.5 Flash', status: 'idle', color: 'text-teal-400', glowColor: 'rgba(20, 184, 166, 0.3)' },
    
    { id: 'security', name: 'Security Auditor', role: 'OWASP Vulnerability Scanner', x: 930, y: 40, phaseNumber: 8, model: 'Gemini 1.5 Flash', status: 'idle', color: 'text-red-400', glowColor: 'rgba(239, 68, 68, 0.3)' },
    { id: 'qa', name: 'QA Automation Bot', role: 'Vitest Assertion Compiler', x: 930, y: 250, phaseNumber: 9, model: 'Gemini 1.5 Pro', status: 'idle', color: 'text-amber-400', glowColor: 'rgba(245, 158, 11, 0.3)' },
    
    { id: 'devops', name: 'DevOps Engineer', role: 'Docker & Nginx Compiler', x: 1150, y: 40, phaseNumber: 11, model: 'Gemini 1.5 Pro', status: 'idle', color: 'text-blue-500', glowColor: 'rgba(59, 130, 246, 0.3)' },
    { id: 'sre', name: 'SRE System Doctor', role: 'Continuous Uptime Monitor', x: 1150, y: 250, phaseNumber: 12, model: 'Gemini 1.5 Pro', status: 'idle', color: 'text-orange-400', glowColor: 'rgba(249, 115, 22, 0.3)' },
  ];

  const [agents, setAgents] = useState<AgentNode[]>(initialAgents);

  // Check VPS configuration on mount
  useEffect(() => {
    fetch('/api/settings')
      .then(r => r.json())
      .then(d => {
        if (!d || !d.vps_host) {
          setVpsConfigured(false);
          setVpsError('VPS Monitor is inactive. Configure VPS credentials in Settings → Secrets.');
          setVpsLoading(false);
        } else {
          setVpsConfigured(true);
        }
      })
      .catch(() => setVpsConfigured(true));
  }, []);

  // Fetch SRE metrics if configured
  const fetchVpsMetrics = async () => {
    if (vpsConfigured === false) return;
    try {
      const r = await fetch('/api/vps/metrics');
      if (!r.ok) { const d = await r.json(); throw new Error(d.error || 'Failed'); }
      setMetrics(await r.json());
      setVpsLastUpdated(new Date().toLocaleTimeString());
      setVpsError('');
    } catch (e: unknown) {
      setVpsError(e instanceof Error ? e.message : String(e));
    } finally {
      setVpsLoading(false);
    }
  };

  useEffect(() => {
    if (vpsConfigured === false || activeTab !== 'sre') return;
    fetchVpsMetrics();
    const t = setInterval(fetchVpsMetrics, 10000);
    return () => clearInterval(t);
  }, [vpsConfigured, activeTab]);

  // Fetch alert rules
  useEffect(() => {
    if (activeTab === 'sre') {
      fetch('/api/monitor/alerts').then(r => r.json()).then(d => setAlertRules(d.rules || [])).catch(() => {});
    }
  }, [activeTab]);

  // Live VPS SSH logs stream
  useEffect(() => {
    if (activeTab !== 'sre' || !vpsConfigured) return;
    const es = new EventSource(`/api/vps/logs/stream?service=${selectedService}`);
    es.onmessage = (e) => {
      try { const d = JSON.parse(e.data); if (d.log) setLogs(p => [...p.slice(-49), d.log]); } catch (_) {}
    };
    es.onerror = () => setLogs(p => [...p, '[Stream disconnected — retrying...]']);
    return () => es.close();
  }, [selectedService, activeTab, vpsConfigured]);

  // Alert Rule handlers
  const addAlert = async () => {
    if (!newRule.label.trim()) return;
    setAddingAlert(true);
    try {
      const r = await fetch('/api/monitor/alerts', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(newRule),
      });
      const d = await r.json();
      if (d.rule) {
        setAlertRules(a => [...a, d.rule]);
        setShowAddAlert(false);
        setNewRule({ metric: 'cpu', operator: '>', threshold: 80, label: '' });
      }
    } catch (_) {} finally { setAddingAlert(false); }
  };

  const removeAlert = async (id: number) => {
    await fetch(`/api/monitor/alerts/${id}`, { method: 'DELETE' }).catch(() => {});
    setAlertRules(a => a.filter(x => x.id !== id));
  };

  // --- TAB 1: WORKFLOW ORCHESTRATION SYNC ---
  const fetchWorkflows = async () => {
    try {
      const res = await fetch('/api/workflows');
      if (res.ok) {
        const data = await res.json();
        setWorkflows(data.workflows || []);
        if (data.workflows?.length > 0 && !activeWorkflowId) {
          setActiveWorkflowId(data.workflows[0].id);
        }
      }
    } catch (e) {
      console.error(e);
    }
  };

  const fetchPhases = async (id: number) => {
    try {
      const res = await fetch(`/api/orchestrator/workflows/${id}`);
      if (res.ok) {
        const data = await res.json();
        const activePhases: Phase[] = data.phases || [];
        setPhases(activePhases);

        // Sync statuses of Agent nodes with active db phases
        setAgents(prev => prev.map(agent => {
          if (agent.id === 'orchestrator') {
            const isWorkflowRunning = activePhases.some(p => p.status === 'running' || p.status === 'awaiting_approval');
            return { ...agent, status: isWorkflowRunning ? 'processing' : 'idle' };
          }

          const matchedPhase = activePhases.find(p => p.phase_number === agent.phaseNumber);
          if (matchedPhase) {
            let s: 'idle' | 'processing' | 'completed' | 'failed' = 'idle';
            if (matchedPhase.status === 'done') s = 'completed';
            else if (matchedPhase.status === 'running' || matchedPhase.status === 'awaiting_approval') s = 'processing';
            else if (matchedPhase.status === 'failed') s = 'failed';
            return { ...agent, status: s };
          }
          return agent;
        }));
      }
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    if (activeTab !== 'canvas') return;
    fetchWorkflows();
    const interval = setInterval(fetchWorkflows, 10000);
    return () => clearInterval(interval);
  }, [activeTab]);

  useEffect(() => {
    if (!activeWorkflowId || activeTab !== 'canvas') return;
    fetchPhases(activeWorkflowId);
    
    // SSE Stream for real-time flowchart phase animations
    const eventSource = new EventSource(`/api/orchestrator/workflows/${activeWorkflowId}/stream`);
    eventSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.updated) {
          fetchPhases(activeWorkflowId);
        }
      } catch (e) {
        console.error("flowchart SSE parse error", e);
      }
    };
    eventSource.onerror = () => {
      eventSource.close();
    };
    return () => eventSource.close();
  }, [activeWorkflowId, activeTab]);

  const triggerTelemetryPulse = () => {
    setPulseTriggered(true);
    setTimeout(() => setPulseTriggered(false), 2000);
  };

  // Find hover description or state
  const getAgentDetail = (agent: AgentNode) => {
    const matchedPhase = phases.find(p => p.phase_number === agent.phaseNumber);
    return {
      status: agent.status.toUpperCase(),
      description: matchedPhase ? matchedPhase.phase_name : agent.role,
      sub: matchedPhase ? matchedPhase.phase_description : 'Awaiting orchestrator command.'
    };
  };

  return (
    <div className="flex-1 h-full bg-[#09090b] text-gray-300 overflow-y-auto p-4 md:p-6 shimmer-bg flex flex-col">
      <style>{`
        @keyframes dash {
          to { stroke-dashoffset: -40; }
        }
        .pulse-path {
          stroke-dasharray: 6, 8;
          animation: dash 1.5s linear infinite;
        }
        .pulse-path-fast {
          stroke-dasharray: 4, 6;
          animation: dash 0.75s linear infinite;
        }
        .pulse-path-triggered {
          stroke-dasharray: 8, 4;
          animation: dash 0.4s linear infinite;
        }
        .glow-active-agent {
          box-shadow: 0 0 20px var(--glow-color);
        }
      `}</style>

      <div className="max-w-6xl mx-auto space-y-6 w-full flex-1 flex flex-col">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--color-border-subtle)] pb-4 shrink-0">
          <div>
            <h2 className="text-xl font-bold text-white flex items-center gap-2.5">
              <Activity className="w-5 h-5 text-[var(--color-accent-cyan)] animate-pulse" />
              SRE & Pipeline Monitoring View
            </h2>
            <p className="text-xs text-[var(--color-text-muted)] mt-1">
              Visualize collaborated multi-agent pipelines and virtual environment node metrics.
            </p>
          </div>

          {/* Navigation tabs */}
          <div className="flex bg-[var(--color-surface-panel)] border border-[var(--color-border-subtle)] p-1 rounded-xl text-xs font-semibold shrink-0">
            <button
              onClick={() => setActiveTab('canvas')}
              className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg cursor-pointer transition-all ${
                activeTab === 'canvas' ? 'bg-blue-600 text-white shadow' : 'text-gray-400 hover:text-white'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              Agent Canvas
            </button>
            <button
              onClick={() => setActiveTab('sre')}
              className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg cursor-pointer transition-all ${
                activeTab === 'sre' ? 'bg-blue-600 text-white shadow' : 'text-gray-400 hover:text-white'
              }`}
            >
              <Server className="w-3.5 h-3.5" />
              SRE Node Metrics
            </button>
          </div>
        </div>

        {/* --- TAB 1: INTERACTIVE AGENT CANVAS --- */}
        {activeTab === 'canvas' && (
          <div className="flex-1 flex flex-col space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[var(--color-surface-panel)] border border-[var(--color-border-subtle)] px-4 py-3 rounded-2xl">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-gray-400">Target Workflow Pipeline:</span>
                <select
                  className="bg-[#09090b] border border-[var(--color-border-subtle)] rounded-lg px-2.5 py-1 text-xs outline-none text-gray-200"
                  value={activeWorkflowId || ''}
                  onChange={(e) => setActiveWorkflowId(parseInt(e.target.value))}
                >
                  {workflows.map(wf => (
                    <option key={wf.id} value={wf.id}>#{wf.id} - {wf.title.slice(0, 40)}...</option>
                  ))}
                  {workflows.length === 0 && <option value="">No Active Workflows</option>}
                </select>
              </div>
              
              <div className="flex gap-2">
                <button
                  onClick={triggerTelemetryPulse}
                  className="px-3.5 py-1.5 bg-blue-600/10 hover:bg-blue-600/25 border border-blue-500/20 text-blue-400 rounded-lg text-xs font-bold transition-all hover:scale-102 cursor-pointer flex items-center gap-1.5 shadow-[0_0_15px_rgba(59,130,246,0.15)]"
                >
                  <Sparkles className="w-3.5 h-3.5 animate-spin-slow" />
                  Inject Telemetry Pulse
                </button>
                <button 
                  onClick={() => { if (activeWorkflowId) fetchPhases(activeWorkflowId); fetchWorkflows(); }}
                  className="p-1.5 bg-white/[0.02] border border-[var(--color-border-subtle)] hover:border-blue-500/20 rounded-lg text-gray-400 hover:text-white transition-all cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* FLOWCHART CANVAS CORE */}
            <div className="flex-1 overflow-x-auto overflow-y-hidden border border-[var(--color-border-subtle)] rounded-2xl glass-panel relative p-4 scrollbar-thin flex flex-col justify-center min-h-[460px]">
              
              {/* Outer scaled scroll frame container */}
              <div className="relative w-[1380px] h-[360px] mx-auto shrink-0 select-none">
                
                {/* SVG Connections Overlay */}
                <svg className="absolute inset-0 w-full h-full pointer-events-none z-0">
                  <defs>
                    <linearGradient id="blueCyan" x1="0%" y1="0%" x2="100%" y2="0%">
                      <stop offset="0%" stopColor="#06b6d4" />
                      <stop offset="100%" stopColor="#3b82f6" />
                    </linearGradient>
                    <linearGradient id="cyanPurple" x1="0%" y1="0%" x2="100%" y2="0%">
                      <stop offset="0%" stopColor="#06b6d4" stopOpacity="0.8" />
                      <stop offset="50%" stopColor="#3b82f6" stopOpacity="0.8" />
                      <stop offset="100%" stopColor="#a855f7" stopOpacity="0.8" />
                    </linearGradient>
                  </defs>

                  {/* Dynamic path connections drawn between coordinating nodes */}
                  {/* Planning -> Architecture */}
                  <path d="M 170 95 L 270 95" stroke="rgba(63, 63, 70, 0.4)" strokeWidth="2.5" fill="none" />
                  <path d="M 170 95 L 270 95" stroke="#06b6d4" strokeWidth="2" fill="none" className={`pulse-path ${pulseTriggered ? 'stroke-blue-400 pulse-path-triggered' : ''}`} />

                  <path d="M 170 305 L 270 305" stroke="rgba(63, 63, 70, 0.4)" strokeWidth="2.5" fill="none" />
                  <path d="M 170 305 L 270 305" stroke="#ec4899" strokeWidth="2" fill="none" className={`pulse-path ${pulseTriggered ? 'stroke-pink-400 pulse-path-triggered' : ''}`} />

                  {/* Architecture -> Orchestrator */}
                  <path d="M 390 95 Q 490 95 490 200" stroke="rgba(63, 63, 70, 0.4)" strokeWidth="2.5" fill="none" />
                  <path d="M 390 95 Q 490 95 490 200" stroke="url(#cyanPurple)" strokeWidth="2" fill="none" className={`pulse-path ${pulseTriggered ? 'pulse-path-triggered' : ''}`} />

                  <path d="M 390 305 Q 490 305 490 220" stroke="rgba(63, 63, 70, 0.4)" strokeWidth="2.5" fill="none" />
                  <path d="M 390 305 Q 490 305 490 220" stroke="url(#cyanPurple)" strokeWidth="2" fill="none" className={`pulse-path ${pulseTriggered ? 'pulse-path-triggered' : ''}`} />

                  {/* Orchestrator -> Coder */}
                  <path d="M 610 200 Q 610 95 710 95" stroke="rgba(63, 63, 70, 0.4)" strokeWidth="2.5" fill="none" />
                  <path d="M 610 200 Q 610 95 710 95" stroke="#10b881" strokeWidth="2" fill="none" className={`pulse-path ${pulseTriggered ? 'pulse-path-triggered' : ''}`} />

                  <path d="M 610 220 Q 610 305 710 305" stroke="rgba(63, 63, 70, 0.4)" strokeWidth="2.5" fill="none" />
                  <path d="M 610 220 Q 610 305 710 305" stroke="#14b8a6" strokeWidth="2" fill="none" className={`pulse-path ${pulseTriggered ? 'pulse-path-triggered' : ''}`} />

                  {/* Coder -> Quality & Security */}
                  <path d="M 830 95 L 930 95" stroke="rgba(63, 63, 70, 0.4)" strokeWidth="2.5" fill="none" />
                  <path d="M 830 95 L 930 95" stroke="#f59e0b" strokeWidth="2" fill="none" className={`pulse-path ${pulseTriggered ? 'pulse-path-triggered' : ''}`} />

                  <path d="M 830 305 L 930 305" stroke="rgba(63, 63, 70, 0.4)" strokeWidth="2.5" fill="none" />
                  <path d="M 830 305 L 930 305" stroke="#ef4444" strokeWidth="2" fill="none" className={`pulse-path ${pulseTriggered ? 'pulse-path-triggered' : ''}`} />

                  {/* Quality & Security -> Deployments */}
                  <path d="M 1050 95 L 1150 95" stroke="rgba(63, 63, 70, 0.4)" strokeWidth="2.5" fill="none" />
                  <path d="M 1050 95 L 1150 95" stroke="#3b82f6" strokeWidth="2" fill="none" className={`pulse-path ${pulseTriggered ? 'pulse-path-triggered' : ''}`} />

                  <path d="M 1050 305 L 1150 305" stroke="rgba(63, 63, 70, 0.4)" strokeWidth="2.5" fill="none" />
                  <path d="M 1050 305 L 1150 305" stroke="#f97316" strokeWidth="2" fill="none" className={`pulse-path ${pulseTriggered ? 'pulse-path-triggered' : ''}`} />

                </svg>

                {/* Render nodes as glass-cards */}
                {agents.map((agent) => {
                  const nodeDetails = getAgentDetail(agent);
                  const isHovered = hoveredAgent === agent.id;
                  const isProcessing = agent.status === 'processing';
                  const isCompleted = agent.status === 'completed';
                  const isFailed = agent.status === 'failed';

                  return (
                    <div
                      key={agent.id}
                      style={{
                        position: 'absolute',
                        left: `${agent.x}px`,
                        top: `${agent.y}px`,
                        '--glow-color': agent.glowColor
                      } as React.CSSProperties}
                      onMouseEnter={() => setHoveredAgent(agent.id)}
                      onMouseLeave={() => setHoveredAgent(null)}
                      className={`w-56 p-3.5 rounded-xl border transition-all z-10 duration-300 cursor-pointer ${
                        isProcessing 
                          ? 'bg-blue-500/10 border-blue-500 shadow-[0_0_20px_rgba(59,130,246,0.3)] animate-pulse' 
                          : isCompleted
                          ? 'bg-emerald-500/10 border-emerald-500/30'
                          : isFailed
                          ? 'bg-red-500/10 border-red-500 shadow-[0_0_15px_rgba(239,68,68,0.2)]'
                          : 'bg-[#121214]/80 border-zinc-800/80 hover:border-zinc-700'
                      }`}
                    >
                      {/* Glimmer effect */}
                      {isHovered && (
                        <div className="absolute inset-0 rounded-xl overflow-hidden pointer-events-none">
                          <div className="w-full h-full shimmer-bg opacity-30" />
                        </div>
                      )}

                      <div className="flex items-start justify-between gap-2.5">
                        <div className="space-y-1">
                          <h4 className="text-xs font-extrabold text-white tracking-tight flex items-center gap-1.5">
                            <span className={agent.color}>{agent.name}</span>
                          </h4>
                          <p className="text-[10px] text-[var(--color-text-muted)] leading-relaxed font-semibold">{agent.role}</p>
                        </div>
                        <div className={`p-1.5 rounded-lg bg-zinc-900/60 border border-zinc-800 ${agent.color}`}>
                          {agent.id === 'orchestrator' ? <Bot className="w-3.5 h-3.5" /> : <Terminal className="w-3.5 h-3.5" />}
                        </div>
                      </div>

                      {/* Status indicator rail */}
                      <div className="mt-2.5 pt-2 border-t border-zinc-800/40 flex items-center justify-between text-[9px] font-mono">
                        <div className="flex items-center gap-1.5">
                          <span className={`w-1.5 h-1.5 rounded-full ${
                            isProcessing ? 'bg-blue-400 animate-ping' :
                            isCompleted ? 'bg-emerald-400' :
                            isFailed ? 'bg-red-400 animate-pulse' :
                            'bg-gray-600'
                          }`} />
                          <span className={
                            isProcessing ? 'text-blue-400 font-bold' :
                            isCompleted ? 'text-emerald-400' :
                            isFailed ? 'text-red-400 font-bold' :
                            'text-gray-500'
                          }>{nodeDetails.status}</span>
                        </div>
                        <span className="text-gray-500 font-semibold">{agent.model}</span>
                      </div>

                      {/* Hover Info Panel Tooltip (Modal-like details) */}
                      {isHovered && (
                        <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-3 w-64 bg-zinc-950/95 border border-zinc-800 p-3 rounded-xl shadow-2xl z-30 pointer-events-none backdrop-blur-md">
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between">
                              <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Phase Mapping</span>
                              <span className="text-[9px] px-1.5 py-0.5 rounded bg-blue-500/10 border border-blue-500/20 text-blue-400 font-bold">Phase {agent.phaseNumber}</span>
                            </div>
                            <h5 className="text-xs font-bold text-gray-200">{nodeDetails.description}</h5>
                            <p className="text-[10px] leading-relaxed text-gray-400">{nodeDetails.sub}</p>
                          </div>
                        </div>
                      )}

                    </div>
                  );
                })}

              </div>

            </div>
          </div>
        )}

        {/* --- TAB 2: VPS SRE TELEMETRY VIEW --- */}
        {activeTab === 'sre' && (
          <div className="flex-1 flex flex-col space-y-6">
            {vpsLoading ? (
              <div className="flex flex-col items-center justify-center py-20 text-gray-400 flex-1">
                <RefreshCw className="w-6 h-6 animate-spin text-blue-500 mb-3" />
                <span className="text-sm font-semibold">Connecting to SRE VPS host diagnostics...</span>
              </div>
            ) : vpsError ? (
              <div className="flex flex-col items-center justify-center py-16 gap-4 text-center px-8 flex-1 border border-zinc-800/80 rounded-2xl glass-panel">
                <AlertTriangle className="w-12 h-12 text-red-500 animate-pulse" />
                <div className="space-y-1">
                  <p className="text-red-400 font-bold text-base">SRE Telemetry Host Unreachable</p>
                  <p className="text-gray-500 text-xs max-w-md">{vpsError}</p>
                </div>
                <button 
                  onClick={() => { setVpsLoading(true); fetchVpsMetrics(); }}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-bold transition-all shadow-[0_0_10px_rgba(37,99,235,0.2)] cursor-pointer"
                >
                  Retry Host Handshake
                </button>
              </div>
            ) : (
              <div className="space-y-6 flex-1 flex flex-col">
                {/* VPS Stat Cards */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 shrink-0">
                  <StatCard title="Host CPU Load" value={metrics?.cpu ?? '—'} icon={<Cpu className="w-4 h-4 text-blue-400" />} />
                  <StatCard title="Used Memory" value={metrics?.memory ?? '—'} icon={<HardDrive className="w-4 h-4 text-green-400" />} />
                  <StatCard title="Disk Capacity" value={metrics?.disk ?? '—'} icon={<Server className="w-4 h-4 text-purple-400" />} />
                  <StatCard title="Kernel Uptime" value={metrics?.uptime ?? '—'} icon={<Clock className="w-4 h-4 text-amber-400" />} />
                </div>

                {/* Alerts Rules Panel */}
                <div className="bg-[var(--color-surface-panel)] border border-[var(--color-border-subtle)] rounded-2xl p-5 shrink-0 glow-border-blue">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                      <Bell className="w-4 h-4 text-amber-500 animate-bounce" />
                      Dynamic Alert Triggers
                    </h3>
                    <button
                      onClick={() => setShowAddAlert(s => !s)}
                      className="flex items-center gap-1.5 text-[11px] px-3 py-1.5 bg-amber-600/10 hover:bg-amber-600/20 text-amber-400 rounded-lg border border-amber-600/20 font-bold transition-all cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" /> Configure Alert
                    </button>
                  </div>

                  {showAddAlert && (
                    <div className="flex flex-wrap gap-2 mb-4 p-4 bg-[#09090b] rounded-xl border border-[var(--color-border-subtle)]">
                      <select
                        value={newRule.metric}
                        onChange={e => setNewRule(r => ({ ...r, metric: e.target.value }))}
                        className="bg-[var(--color-surface-input)] text-gray-300 text-xs rounded-lg px-3 py-2 border border-[var(--color-border-subtle)] outline-none"
                      >
                        <option value="cpu">CPU Load %</option>
                        <option value="memory">Memory Used %</option>
                        <option value="disk">Disk Used %</option>
                      </select>
                      <select
                        value={newRule.operator}
                        onChange={e => setNewRule(r => ({ ...r, operator: e.target.value }))}
                        className="bg-[var(--color-surface-input)] text-gray-300 text-xs rounded-lg px-3 py-2 border border-[var(--color-border-subtle)] outline-none"
                      >
                        <option value=">">Breaches Above (%)</option>
                        <option value="<">Falls Below (%)</option>
                      </select>
                      <input
                        type="number" min="0" max="100" value={newRule.threshold}
                        onChange={e => setNewRule(r => ({ ...r, threshold: parseFloat(e.target.value) }))}
                        className="bg-[var(--color-surface-input)] text-gray-300 text-xs rounded-lg px-3 py-2 border border-[var(--color-border-subtle)] w-20 outline-none"
                      />
                      <input
                        type="text" placeholder="E.g. System CPU Peak Warning" value={newRule.label}
                        onChange={e => setNewRule(r => ({ ...r, label: e.target.value }))}
                        className="bg-[var(--color-surface-input)] text-gray-300 text-xs rounded-lg px-3 py-2 border border-[var(--color-border-subtle)] flex-1 min-w-[200px] outline-none"
                      />
                      <button
                        onClick={addAlert} disabled={addingAlert || !newRule.label.trim()}
                        className="px-4 py-2 bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white text-xs font-bold rounded-lg cursor-pointer transition-all"
                      >
                        {addingAlert ? 'Saving...' : 'Add Trigger'}
                      </button>
                    </div>
                  )}

                  {alertRules.length === 0 ? (
                    <p className="text-gray-500 text-xs py-2 italic">
                      No active alerts registered. Configure dynamic triggers to dispatch alerts upon SLA breach.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {alertRules.map(rule => (
                        <div key={rule.id} className="flex items-center justify-between bg-[#09090b] rounded-xl px-4 py-3 border border-zinc-900">
                          <span className="text-xs text-gray-300">
                            <span className="font-mono text-amber-500 font-bold">{rule.metric.toUpperCase()}</span>
                            {' '}{rule.operator} {rule.threshold}% — <span className="font-semibold text-gray-200">{rule.label}</span>
                          </span>
                          <button onClick={() => removeAlert(rule.id)} className="text-gray-500 hover:text-red-400 transition-colors ml-3 cursor-pointer shrink-0">
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Processes and logs */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 flex-1 min-h-[300px]">
                  {/* Processes table */}
                  <div className="bg-[var(--color-surface-panel)] border border-[var(--color-border-subtle)] rounded-2xl flex flex-col h-full overflow-hidden">
                    <div className="p-4 border-b border-[var(--color-border-subtle)] flex items-center justify-between shrink-0 bg-[#0c0c0f]">
                      <h3 className="text-sm font-semibold text-white">Active System Processes</h3>
                      <button onClick={fetchVpsMetrics} className="text-gray-400 hover:text-white cursor-pointer transition-colors">
                        <RefreshCw className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="flex-1 overflow-y-auto p-3 space-y-2 scrollbar-thin">
                      {(metrics?.processes ?? []).length === 0 ? (
                        <p className="text-gray-500 text-xs p-2 italic">No active processes monitored.</p>
                      ) : (
                        (metrics?.processes ?? []).map((p, i) => (
                          <div key={i} className="flex items-center justify-between p-3 bg-[#09090b] hover:bg-white/[0.01] border border-zinc-900 rounded-xl transition-all">
                            <div>
                              <span className="text-xs font-mono font-bold text-gray-200">{p.name}</span>
                              <span className="text-[10px] text-gray-500 font-semibold ml-2.5">PID {p.pid}</span>
                            </div>
                            <div className="flex items-center gap-4 text-xs font-mono text-gray-400">
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                p.status === 'online' ? 'bg-emerald-950/40 text-emerald-400 border border-emerald-500/10' : 'bg-red-950/40 text-red-400 border border-red-500/10'
                              }`}>
                                {p.status}
                              </span>
                              {p.cpu !== undefined && <span className="font-semibold text-blue-400">{p.cpu}% CPU</span>}
                              {p.memory !== undefined && <span>{Math.round(p.memory / 1024 / 1024)} MB</span>}
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  {/* Logs stream */}
                  <div className="bg-[var(--color-surface-panel)] border border-[var(--color-border-subtle)] rounded-2xl flex flex-col h-full overflow-hidden">
                    <div className="p-4 border-b border-[var(--color-border-subtle)] flex items-center justify-between shrink-0 bg-[#0c0c0f]">
                      <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                        <Terminal className="w-4 h-4 text-gray-400" />
                        Live Daemon Logs
                      </h3>
                      <select
                        value={selectedService}
                        onChange={e => { setSelectedService(e.target.value); setLogs([]); }}
                        className="bg-[#09090b] text-gray-200 text-xs rounded-lg px-2.5 py-1.5 border border-[var(--color-border-subtle)] outline-none"
                      >
                        {(metrics?.processes ?? []).map(p => (
                          <option key={p.name} value={p.name}>{p.name}</option>
                        ))}
                        {(metrics?.processes ?? []).length === 0 && <option value="atom">atom</option>}
                      </select>
                    </div>
                    <div className="flex-1 overflow-y-auto p-4 font-mono text-[10px] leading-relaxed text-gray-400 bg-[#09090b] scrollbar-thin">
                      {logs.length === 0 ? (
                        <span className="text-gray-600 italic">Listening for target connection log stream...</span>
                      ) : (
                        logs.map((line, i) => (
                          <div key={i} className={`mb-1 whitespace-pre-wrap break-all ${
                            line.includes('ERROR') ? 'text-red-400 font-semibold' : line.includes('WARN') ? 'text-amber-400 font-semibold' : ''
                          }`}>
                            {line}
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>

              </div>
            )}
          </div>
        )}

      </div>
    </div>
  );
}

function StatCard({ title, value, icon }: { title: string; value: string; icon: React.ReactNode }) {
  return (
    <div className="glass-card border border-[var(--color-border-subtle)] rounded-2xl p-5 flex flex-col justify-between hover:scale-102 hover:border-blue-500/20 transition-all">
      <div className="flex items-center justify-between mb-3">
        <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">{title}</span>
        <div className="p-1.5 bg-[#09090b]/80 rounded-lg border border-zinc-900 text-zinc-400">{icon}</div>
      </div>
      <span className="text-lg font-extrabold text-white font-mono tracking-tight leading-none">{value}</span>
    </div>
  );
}

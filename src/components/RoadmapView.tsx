import React, { useEffect, useState } from 'react';
import { Network, Server, PlayCircle, CheckCircle, Clock, ShieldAlert } from 'lucide-react';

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
  agent_icon: string | null;
  agent_color: string | null;
  output: string | null;
}

// Add after the Phase interface
function usePhaseExplanation(workflowId: number, phaseNum: number, isDone: boolean) {
  const [explanation, setExplanation] = useState<string>('');
  const [generating, setGenerating] = useState(false);

  useEffect(() => {
    if (!isDone || !workflowId || !phaseNum) return;
    const load = async () => {
      try {
        const res = await fetch(`/api/orchestrator/workflows/${workflowId}/phases/${phaseNum}/explain`);
        const data = await res.json();
        if (data.generating) {
          setGenerating(true);
          setTimeout(load, 30000);
        } else if (data.explanation?.text) {
          setExplanation(data.explanation.text);
          setGenerating(false);
        }
      } catch {}
    };
    load();
  }, [workflowId, phaseNum, isDone]);

  return { explanation, generating };
}

function PhaseDetails({ phase, workflowId, onDecision }: { phase: Phase, workflowId: number, onDecision: (approved: boolean) => void }) {
  const [activeTab, setActiveTab] = useState<'human' | 'technical'>('human');
  const { explanation, generating } = usePhaseExplanation(workflowId, phase.phase_number, phase.status === 'done');

  if (phase.status === 'pending') {
    return (
      <div className="mt-4 pt-4 border-t border-[var(--color-border-subtle)] text-gray-500 italic text-sm">
        Pending...
      </div>
    );
  }

  if (phase.status === 'running') {
    return (
      <div className="mt-4 pt-4 border-t border-[var(--color-border-subtle)] text-blue-400/60 italic text-sm animate-pulse">
        Generating...
      </div>
    );
  }

  if (!phase.output && phase.status !== 'awaiting_approval') return null;

  if (phase.status === 'awaiting_approval') {
    return (
      <div className="mt-4 pt-4 border-t border-[var(--color-border-subtle)]">
        <HITLApprovalBanner workflowId={workflowId} phaseNum={phase.phase_number} onDecision={onDecision} />
      </div>
    );
  }

  return (
    <div className="mt-4 pt-4 border-t border-[var(--color-border-subtle)]">
      <div className="flex bg-[#0e0e0f] rounded-t-sm border border-b-0 border-[var(--color-border-subtle)] overflow-hidden text-sm">
        <button 
          onClick={() => setActiveTab('human')}
          className={`flex-1 py-2 px-4 transition-colors font-medium border-b-2 ${activeTab === 'human' ? 'bg-[var(--color-surface-panel)] border-blue-500 text-blue-400' : 'border-transparent text-gray-500 hover:text-gray-300'}`}
        >
          Human Language Report
        </button>
        <button 
          onClick={() => setActiveTab('technical')}
          className={`flex-1 py-2 px-4 transition-colors font-medium border-b-2 ${activeTab === 'technical' ? 'bg-[var(--color-surface-panel)] border-green-500 text-green-400' : 'border-transparent text-gray-500 hover:text-gray-300'}`}
        >
          Technical Report
        </button>
      </div>
      
      <div className="bg-[#0e0e0f] border border-[var(--color-border-subtle)] rounded-b-sm p-4 relative min-h-[100px]">
        {activeTab === 'human' && (
          <div className="text-blue-300 text-sm leading-relaxed whitespace-pre-wrap">
            {generating ? (
              <p className="text-blue-400/60 italic animate-pulse flex items-center justify-center h-full pt-4">
                Generating plain-English summary...
              </p>
            ) : explanation || phase.output ? (
              explanation || phase.output
            ) : (
              <p className="text-gray-500 italic">No human language report available.</p>
            )}
          </div>
        )}
        
        {activeTab === 'technical' && (
           <pre className="text-xs text-gray-300 overflow-x-auto whitespace-pre-wrap font-mono">
             {phase.output || <span className="text-gray-500 italic">No technical output recorded.</span>}
           </pre>
        )}
      </div>
    </div>
  );
}

function HITLApprovalBanner({ workflowId, phaseNum, onDecision }: {
  workflowId: number;
  phaseNum: number;
  onDecision: (approved: boolean) => void;
}) {
  const [loading, setLoading] = useState(false);

  const decide = async (approve: boolean) => {
    setLoading(true);
    try {
      const endpoint = approve
        ? `/api/orchestrator/workflows/${workflowId}/approve`
        : `/api/orchestrator/workflows/${workflowId}/reject`;
      await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
      onDecision(approve);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-amber-950/40 border border-amber-700/50 rounded-sm p-5 flex flex-col gap-4">
      <div className="flex items-start gap-3">
        <div className="w-9 h-9 rounded-full bg-amber-500/20 flex items-center justify-center shrink-0 mt-0.5">
          <span className="text-amber-400 text-lg">⚠</span>
        </div>
        <div>
          <h3 className="font-semibold text-amber-300">Human Review Required — Phase {phaseNum}</h3>
          <p className="text-amber-200/70 text-sm mt-1">
            The pipeline has paused at Phase {phaseNum} (Core Implementation). Review the output above
            before authorizing the AI to continue writing production code.
          </p>
        </div>
      </div>
      <div className="flex gap-3">
        <button
          onClick={() => decide(true)}
          disabled={loading}
          className="flex-1 py-2.5 bg-green-600 hover:bg-green-700 disabled:opacity-50 text-white rounded-sm text-sm font-medium transition-colors"
        >
          {loading ? 'Processing...' : '✓ Approve — Continue Pipeline'}
        </button>
        <button
          onClick={() => decide(false)}
          disabled={loading}
          className="flex-1 py-2.5 bg-red-900/60 hover:bg-red-900 disabled:opacity-50 text-red-300 rounded-sm text-sm font-medium transition-colors"
        >
          ✕ Reject — Stop Pipeline
        </button>
      </div>
    </div>
  );
}

export default function RoadmapView({ workspaceId = 1 }: { workspaceId?: number }) {
  const [workflows, setWorkflows] = useState<Workflow[]>([]);
  const [selectedWorkflowId, setSelectedWorkflowId] = useState<number | null>(null);
  const [phases, setPhases] = useState<Phase[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchWorkflows = async () => {
    try {
      const response = await fetch('/api/workflows');
      if (response.ok) {
        const data = await response.json();
        setWorkflows(data.workflows || []);
        if (data.workflows?.length > 0 && !selectedWorkflowId) {
          setSelectedWorkflowId(data.workflows[0].id);
        }
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const fetchPhases = async (id: number) => {
    try {
      const response = await fetch(`/api/workflows/${id}`);
      if (response.ok) {
        const data = await response.json();
        setPhases(data.phases || []);
      }
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    fetchWorkflows();
    // Only poll workflows every 15s as a fallback, SSE covers the rest
    const interval = setInterval(fetchWorkflows, 15000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (!selectedWorkflowId) return;
    
    fetchPhases(selectedWorkflowId);

    // Setup 5s polling when status is running
    const pollInterval = setInterval(() => {
      const activeWf = workflows.find(w => w.id === selectedWorkflowId);
      if (activeWf && activeWf.status === 'running') {
        fetchPhases(selectedWorkflowId);
        fetchWorkflows();
      }
    }, 5000);

    // Setup Server-Sent Events (SSE) for real-time updates
    const eventSource = new EventSource(`/api/orchestrator/workflows/${selectedWorkflowId}/stream`);

    eventSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.updated) {
          fetchPhases(selectedWorkflowId);
          fetchWorkflows(); // update overall status mostly
        }
      } catch (e) {
        console.error("Error parsing SSE data", e);
      }
    };

    eventSource.onerror = (error) => {
      console.warn("SSE stream error/closed, retrying...");
      eventSource.close();
    };

    return () => {
      eventSource.close();
      clearInterval(pollInterval);
    };
  }, [selectedWorkflowId, workflows]);

  if (loading) {
    return <div className="p-8 text-gray-400">Loading roadmap...</div>;
  }

  return (
    <div className="flex flex-col h-full bg-[#0e0e0f] text-gray-200">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between p-4 border-b border-[var(--color-border-subtle)] gap-4 shrink-0">
        <h1 className="text-lg font-semibold flex items-center gap-2">
          <Network className="w-5 h-5 text-blue-500" /> AI Pipeline Roadmap
        </h1>
        <select 
          className="bg-[var(--color-surface-panel)] border border-[var(--color-border-subtle)] rounded-md px-3 py-1.5 text-sm outline-none w-full sm:w-64 text-gray-300"
          value={selectedWorkflowId || ''}
          onChange={(e) => setSelectedWorkflowId(parseInt(e.target.value))}
        >
          {workflows.map(wf => (
            <option key={wf.id} value={wf.id}>#{wf.id} - {wf.title}</option>
          ))}
        </select>
      </div>

      <div className="flex-1 overflow-y-auto p-6 space-y-6">
        {workflows.length === 0 ? (
          <div className="text-center text-gray-500 py-12">No active workflows. Send a plan request from the Chat to begin.</div>
        ) : (
          <div className="relative border-l border-[var(--color-border-subtle)] ml-4 pl-8 space-y-8">
            {phases.map((phase) => (
              <div key={phase.id} className="relative">
                {/* Timeline Dot */}
                <div className={`absolute -left-[41px] top-1 w-5 h-5 rounded-full border-4 border-[#0e0e0f] flex items-center justify-center shrink-0 ${
                  phase.status === 'done' ? 'bg-green-500' :
                  phase.status === 'running' ? 'bg-blue-500 animate-pulse' :
                  phase.status === 'awaiting_approval' ? 'bg-yellow-500 animate-pulse' :
                  phase.status === 'failed' ? 'bg-red-500' :
                  'bg-[var(--color-surface-input)]'
                }`}>
                  {phase.status === 'running' && <PlayCircle className="w-full h-full text-blue-100" />}
                  {phase.status === 'awaiting_approval' && <ShieldAlert className="w-3 h-3 text-yellow-100" />}
                </div>

                {/* Phase Content */}
                <div className={`bg-[var(--color-surface-panel)] border border-[var(--color-border-subtle)] rounded-sm p-5 ${
                  phase.status === 'running' ? 'ring-1 ring-blue-500/50' : 
                  phase.status === 'awaiting_approval' ? 'ring-2 ring-yellow-500/80 shadow-[0_0_15px_rgba(234,179,8,0.15)] bg-[#20201a]' : ''
                }`}>
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="w-full">
                      <div className="text-xs font-semibold text-gray-500 tracking-wider mb-1">
                        PHASE {phase.phase_number}
                        {phase.status === 'running' && <span className="ml-2 text-blue-400">● RUNNING</span>}
                        {phase.status === 'awaiting_approval' && <span className="ml-2 text-yellow-400">● HITL APPROVAL REQUIRED</span>}
                      </div>
                      <h3 className="text-lg font-medium text-gray-200">{phase.phase_name}</h3>
                      <p className="text-sm text-gray-400 mt-1">{phase.phase_description}</p>
                    </div>
                    {phase.agent_name && (
                      <div className="flex shrink-0 items-center gap-2 text-xs bg-[var(--color-surface-input)] px-2 py-1 rounded" style={{ color: phase.agent_color || '#fff' }}>
                        <Server className="w-3.5 h-3.5" /> {phase.agent_name}
                      </div>
                    )}
                  </div>
                  
                  <PhaseDetails 
                    phase={phase} 
                    workflowId={selectedWorkflowId!} 
                    onDecision={(approved) => {
                      fetchPhases(selectedWorkflowId!);
                      fetchWorkflows();
                    }} 
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

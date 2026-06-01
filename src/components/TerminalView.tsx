import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Terminal } from 'xterm';
import { FitAddon } from 'xterm-addon-fit';
import 'xterm/css/xterm.css';
import { TerminalSquare, RefreshCw, AlertTriangle } from 'lucide-react';

export default function TerminalView() {
  const containerRef = useRef<HTMLDivElement>(null);
  const termRef = useRef<Terminal | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const fitRef = useRef<FitAddon | null>(null);
  const cleanupRef = useRef<(() => void) | null>(null);
  const [status, setStatus] = useState<'connecting' | 'connected' | 'error' | 'closed'>('connecting');
  const [errorMsg, setErrorMsg] = useState('');
  const [vpsConfigured, setVpsConfigured] = useState<boolean | null>(null);

  useEffect(() => {
    fetch('/api/settings')
      .then(r => r.json())
      .then(d => {
        if (!d || !d.vps_host) {
          setVpsConfigured(false);
          setStatus('error');
          setErrorMsg('SSH Terminal requires VPS_HOST and VPS_SSH_PASS in Settings → Secrets.');
        } else {
          setVpsConfigured(true);
        }
      })
      .catch(() => {
        setVpsConfigured(true);
      });
  }, []);

  const connect = useCallback(() => {
    if (vpsConfigured === false) return;
    if (cleanupRef.current) { cleanupRef.current(); cleanupRef.current = null; }
    setStatus('connecting'); setErrorMsg('');

    if (termRef.current) { try { termRef.current.dispose(); } catch (_) {} termRef.current = null; }

    const term = new Terminal({
      cursorBlink: true,
      fontSize: 13,
      fontFamily: '"JetBrains Mono", "Fira Code", "Cascadia Code", monospace',
      theme: {
        background: '#0e0e0f', foreground: '#e5e7eb', cursor: '#60a5fa',
        selectionBackground: '#3b82f640',
        red: '#ef4444', green: '#22c55e', yellow: '#f59e0b', blue: '#3b82f6',
        magenta: '#8b5cf6', cyan: '#06b6d4', white: '#e5e7eb',
        brightBlack: '#4b5563', brightWhite: '#f9fafb',
        brightRed: '#f87171', brightGreen: '#4ade80', brightYellow: '#fbbf24',
        brightBlue: '#60a5fa', brightMagenta: '#a78bfa', brightCyan: '#22d3ee',
      },
      scrollback: 2000,
      allowProposedApi: true,
    });

    const fit = new FitAddon();
    term.loadAddon(fit);
    termRef.current = term;
    fitRef.current = fit;

    if (containerRef.current) {
      term.open(containerRef.current);
      requestAnimationFrame(() => { 
        try { 
          if (term.element && containerRef.current && containerRef.current.clientWidth > 0 && containerRef.current.clientHeight > 0) {
            const d = fit.proposeDimensions();
            if (d && !isNaN(d.cols) && !isNaN(d.rows)) term.resize(d.cols, d.rows);
          }
        } catch (_) {} 
      });
    }

    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    let wsUrl = `${proto}//${window.location.host}/api/terminal`;
    if (window.location.port === '5173') {
        const hostname = window.location.hostname;
        wsUrl = `${proto}//${hostname}:3000/api/terminal`;
    }
    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => {
      setStatus('connected');
      term.writeln('\r\n\x1b[32m✓ SSH connection established\x1b[0m\r\n');
    };
    ws.onmessage = (e) => { if (termRef.current) term.write(e.data); };
    ws.onerror = () => {
      setStatus('error');
      setErrorMsg('WebSocket connection failed. Make sure VPS_HOST and VPS_SSH_PASS are configured in Settings.');
      term.writeln('\r\n\x1b[31m✗ Connection error — check Settings → SSH Password\x1b[0m');
    };
    ws.onclose = (ev) => {
      if (ev.code !== 1000) {
        setStatus('closed');
        term.writeln('\r\n\x1b[33m⚠ Session closed — click Reconnect to start a new session\x1b[0m');
      }
    };
    term.onData((d) => { if (ws.readyState === WebSocket.OPEN) ws.send(d); });

    const obs = new ResizeObserver((entries) => { 
      try { 
        for (const entry of entries) {
          const { width, height } = entry.contentRect;
          if (width > 0 && height > 0 && term.element) {
            const d = fit.proposeDimensions();
            if (d && !isNaN(d.cols) && !isNaN(d.rows)) term.resize(d.cols, d.rows);
          }
        }
      } catch (_) {} 
    });
    if (containerRef.current) obs.observe(containerRef.current);

    cleanupRef.current = () => {
      obs.disconnect();
      try { ws.close(1000); } catch (_) {}
      try { term.dispose(); } catch (_) {}
    };
  }, [vpsConfigured]);

  useEffect(() => {
    connect();
    return () => { if (cleanupRef.current) cleanupRef.current(); };
  }, [connect]);

  const statusConfig = {
    connecting: { label: '● Connecting...', cls: 'bg-blue-900/40 text-blue-400' },
    connected:  { label: '● Connected',     cls: 'bg-green-900/40 text-green-400' },
    error:      { label: '✗ Error',          cls: 'bg-red-900/40 text-red-400' },
    closed:     { label: '○ Closed',         cls: 'bg-gray-900/40 text-gray-500' },
  };

  return (
    <div className="flex flex-col h-full bg-[#0e0e0f]">
      <div className="h-11 bg-[var(--color-surface-panel)] border-b border-[var(--color-border-subtle)] flex items-center justify-between px-4 shrink-0">
        <div className="flex items-center gap-2">
          <TerminalSquare className="w-4 h-4 text-green-400" />
          <span className="text-sm font-medium text-gray-300">SSH Terminal</span>
          <span className={`ml-2 text-[11px] px-2 py-0.5 rounded-full font-medium ${statusConfig[status].cls}`}>
            {statusConfig[status].label}
          </span>
        </div>
        <button
          onClick={connect}
          className="flex items-center gap-1.5 text-xs px-3 py-1.5 bg-[var(--color-surface-input)] hover:bg-[var(--color-border-subtle)] text-gray-400 hover:text-gray-200 rounded-md border border-[var(--color-border-subtle)] transition-colors"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${status === 'connecting' ? 'animate-spin' : ''}`} />
          Reconnect
        </button>
      </div>

      {errorMsg && (
        <div className="bg-red-900/20 text-red-400 px-4 py-2 text-xs border-b border-red-900/30 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      <div className="flex-1 p-2 relative">
        <div ref={containerRef} className="absolute inset-2" />
      </div>
    </div>
  );
}

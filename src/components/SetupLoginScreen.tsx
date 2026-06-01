import React, { useState, useEffect } from 'react';
import { Lock, LogIn, KeyRound } from 'lucide-react';

interface Props {
  needsSetup: boolean;
  onSuccess: () => void;
}

export function SetupLoginScreen({ needsSetup, onSuccess }: Props) {
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password) return;
    setLoading(true);
    setError('');

    try {
      const endpoint = needsSetup ? '/api/setup' : '/api/auth/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Authentication failed. Invalid password.');
      
      localStorage.setItem('ATOM_API_KEY', password);
      onSuccess();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md">
      <div className="bg-[var(--color-surface-panel)] p-8 rounded-sm border border-[var(--color-border-subtle)] shadow-none max-w-md w-full mx-4">
        <div className="flex flex-col items-center mb-8">
          <div className="w-16 h-16 bg-blue-600/10 rounded-full flex items-center justify-center text-blue-500 mb-4 ring-4 ring-blue-600/5">
            {needsSetup ? <KeyRound className="w-8 h-8" /> : <Lock className="w-8 h-8" />}
          </div>
          <h2 className="text-2xl font-bold text-gray-100 tracking-tight">
            {needsSetup ? 'Initial Setup' : 'Welcome Back'}
          </h2>
          <p className="text-gray-400 text-center mt-2 text-sm">
            {needsSetup 
              ? 'Create an admin password to secure your Agent IDE instance.' 
              : 'Enter your password to access the workspace.'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label className="block text-sm font-medium text-gray-400 mb-1.5 ml-1">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full bg-[#0e0e0f] border border-[var(--color-border-subtle)] rounded-sm px-4 py-2.5 text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all font-mono"
              placeholder={needsSetup ? "Minimum 8 characters" : "••••••••"}
              required
              autoFocus
            />
          </div>

          {error && (
            <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-sm text-red-500 text-sm">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading || !password}
            className="w-full bg-blue-600 hover:bg-blue-500 text-white font-medium py-2.5 rounded-sm transition-colors flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? (
              <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            ) : (
              <>
                <LogIn className="w-5 h-5" />
                {needsSetup ? 'Set Password' : 'Login'}
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}

import React, { useState, useEffect } from 'react';
import { Lock, Plus, Trash2, Key } from 'lucide-react';

interface Secret { id: number; key_name: string; description: string; service_name: string; created_at: string; }

export default function SecretsView({ workspaceId }: { workspaceId: number }) {
  const [secrets, setSecrets] = useState<Secret[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ key_name: '', value: '', description: '', service_name: '' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const load = async () => {
    try {
      const res = await fetch(`/api/secrets/${workspaceId}`);
      if (!res.ok) throw new Error("Failed to fetch secrets");
      const data = await res.json();
      setSecrets(data.secrets || []);
    } catch(e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [workspaceId]);

  const save = async () => {
    if (!form.key_name.match(/^[A-Z0-9_]+$/)) {
      setError('Key name must be uppercase letters, numbers, and underscores only (e.g. MY_API_KEY)');
      return;
    }
    if (!form.value) { setError('Value is required'); return; }
    setSaving(true); setError('');
    try {
      const res = await fetch(`/api/secrets/${workspaceId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ keyName: form.key_name, value: form.value, description: form.description, serviceName: form.service_name })
      });
      if (!res.ok) {
        let errData = await res.text();
        try { errData = JSON.parse(errData).error; } catch(e){}
        throw new Error(errData || 'Failed to save secret');
      }
      setForm({ key_name: '', value: '', description: '', service_name: '' });
      setShowAdd(false);
      await load();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (keyName: string) => {
    if (!confirm(`Delete secret "${keyName}"? This cannot be undone.`)) return;
    await fetch(`/api/secrets/${workspaceId}/${keyName}`, { method: 'DELETE' });
    await load();
  };

  return (
    <div className="p-4 md:p-6 max-w-3xl mx-auto space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-white flex items-center gap-2">
          <Lock className="w-5 h-5 text-purple-400" /> Secrets Vault
        </h2>
        <button
          onClick={() => setShowAdd(!showAdd)}
          className="flex items-center gap-2 px-3 py-1.5 bg-purple-600 hover:bg-purple-700 text-white rounded-sm text-sm"
        >
          <Plus className="w-4 h-4" /> Add Secret
        </button>
      </div>

      {showAdd && (
        <div className="bg-[var(--color-surface-panel)] border border-[var(--color-border-subtle)] rounded-sm p-4 space-y-3">
          <input
            placeholder="KEY_NAME (uppercase, underscores)"
            value={form.key_name}
            onChange={e => setForm(f => ({ ...f, key_name: e.target.value.toUpperCase().replace(/[^A-Z0-9_]/g, '') }))}
            className="w-full bg-[#0e0e0f] border border-[var(--color-border-subtle)] rounded-sm px-3 py-2 text-sm text-gray-200 placeholder-gray-600 font-mono"
          />
          <input
            type="password"
            placeholder="Secret value (encrypted at rest)"
            value={form.value}
            onChange={e => setForm(f => ({ ...f, value: e.target.value }))}
            className="w-full bg-[#0e0e0f] border border-[var(--color-border-subtle)] rounded-sm px-3 py-2 text-sm text-gray-200 placeholder-gray-600"
          />
          <input
            placeholder="Description (optional)"
            value={form.description}
            onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
            className="w-full bg-[#0e0e0f] border border-[var(--color-border-subtle)] rounded-sm px-3 py-2 text-sm text-gray-200 placeholder-gray-600"
          />
          <input
            placeholder="Service name (optional, e.g. github, stripe)"
            value={form.service_name}
            onChange={e => setForm(f => ({ ...f, service_name: e.target.value }))}
            className="w-full bg-[#0e0e0f] border border-[var(--color-border-subtle)] rounded-sm px-3 py-2 text-sm text-gray-200 placeholder-gray-600"
          />
          {error && <p className="text-red-400 text-sm">{error}</p>}
          <div className="flex gap-2">
            <button onClick={save} disabled={saving}
              className="px-4 py-2 bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white rounded-sm text-sm">
              {saving ? 'Saving...' : 'Save Secret'}
            </button>
            <button onClick={() => { setShowAdd(false); setError(''); }}
              className="px-4 py-2 bg-[var(--color-surface-input)] hover:bg-[var(--color-border-subtle)] text-gray-300 rounded-sm text-sm">
              Cancel
            </button>
          </div>
        </div>
      )}

      {loading ? (
        <p className="text-gray-500 text-sm">Loading secrets...</p>
      ) : secrets.length === 0 ? (
        <div className="text-center py-12 text-gray-600">
          <Lock className="w-10 h-10 mx-auto mb-3 opacity-30" />
          <p>No secrets stored yet.</p>
          <p className="text-sm mt-1">Add API keys, passwords, and tokens above.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {secrets.map(s => (
            <div key={s.id} className="bg-[var(--color-surface-panel)] border border-[var(--color-border-subtle)] rounded-sm p-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-sm bg-purple-500/10 flex items-center justify-center">
                  <Key className="w-4 h-4 text-purple-400" />
                </div>
                <div>
                  <span className="text-sm font-mono font-medium text-gray-200">{s.key_name}</span>
                  {s.description && <p className="text-xs text-gray-500 mt-0.5">{s.description}</p>}
                  {s.service_name && <span className="text-xs bg-[var(--color-surface-input)] text-gray-400 px-1.5 py-0.5 rounded mt-1 inline-block">{s.service_name}</span>}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-mono text-gray-600 bg-[#0e0e0f] px-2 py-1 rounded">••••••••</span>
                <button onClick={() => remove(s.key_name)} className="p-1.5 text-gray-600 hover:text-red-400 transition-colors">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

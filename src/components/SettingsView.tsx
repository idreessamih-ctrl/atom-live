import React, { useState, useEffect } from 'react';
import { Save, TerminalSquare, Bot, CheckCircle, XCircle, Eye, EyeOff } from 'lucide-react';

export default function SettingsView() {
  const [settings, setSettings] = useState({
    vps_host: '', vps_user: 'root', vps_pass: '', vps_pass_set: false,
    github_token: '', github_token_set: false,
    github_connected: false, gemini_connected: false, ai_url: '', ai_model: '', demo_mode: false
  });
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [models, setModels] = useState<string[]>([]);
  const [showPass, setShowPass] = useState(false);
  const [testVPS, setTestVPS] = useState<{ loading: boolean; success?: boolean; text?: string }>({ loading: false });
  const [testAI, setTestAI] = useState<{ loading: boolean; success?: boolean; text?: string }>({ loading: false });

  useEffect(() => {
    fetch('/api/settings').then(r => r.json()).then(d => { if (d) setSettings(s => ({ ...s, ...d })); });
    fetch('/api/models').then(r => r.json()).then(d => { if (d?.models) setModels(d.models); });
  }, []);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setSettings(p => ({ ...p, [e.target.name]: e.target.value }));

  const save = async () => {
    setSaving(true); setSaved(false);
    await fetch('/api/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        vps_host: settings.vps_host,
        vps_user: settings.vps_user,
        vps_pass: settings.vps_pass || undefined,
        github_token: settings.github_token || undefined,
        ai_url: settings.ai_url,
        ai_model: settings.ai_model,
      }),
    });
    setSaving(false); setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  };

  const runTestVPS = async () => {
    setTestVPS({ loading: true });
    try {
      const r = await fetch('/api/settings/test-vps');
      const d = await r.json();
      setTestVPS({ loading: false, success: d.success, text: d.success ? d.output : d.error });
    } catch (e: unknown) { setTestVPS({ loading: false, success: false, text: e instanceof Error ? e.message : String(e) }); }
  };

  const runTestAI = async () => {
    setTestAI({ loading: true });
    try {
      const r = await fetch('/api/settings/test-ai', { method: 'POST' });
      const d = await r.json();
      setTestAI({ loading: false, success: d.success, text: d.success ? d.output : d.error });
    } catch (e: unknown) { setTestAI({ loading: false, success: false, text: e instanceof Error ? e.message : String(e) }); }
  };

  return (
    <div className="flex-1 h-full overflow-y-auto p-4 md:p-8 bg-[#0e0e0f]">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-bold text-gray-100">System Settings</h1>
          <button
            onClick={save}
            disabled={saving}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-sm text-sm font-medium"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Saving...' : saved ? '✓ Saved' : 'Save Changes'}
          </button>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            { label: 'Demo Mode', ok: settings.demo_mode, amber: true },
            { label: 'Gemini AI', ok: settings.gemini_connected },
            { label: 'GitHub', ok: settings.github_connected },
            { label: 'SSH Password', ok: settings.vps_pass_set },
          ].map(({ label, ok, amber }) => (
            <div key={label} className="bg-[var(--color-surface-panel)] border border-[var(--color-border-subtle)] rounded-sm p-3 flex items-center justify-between">
              <span className="text-sm text-gray-400">{label}</span>
              {ok
                ? <CheckCircle className={`w-5 h-5 ${amber ? 'text-amber-400' : 'text-green-500'}`} />
                : <XCircle className="w-5 h-5 text-gray-600" />}
            </div>
          ))}
        </div>

        <section className="bg-[var(--color-surface-panel)] border border-[var(--color-border-subtle)] rounded-sm p-6 space-y-4">
          <h2 className="text-base font-semibold text-gray-100 flex items-center gap-2">
            <TerminalSquare className="w-5 h-5 text-blue-400" /> VPS & SSH Configuration
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-[13px] font-medium text-gray-400">VPS Host / IP</label>
              <input
                type="text" name="vps_host" value={settings.vps_host} onChange={handleChange}
                placeholder="109.199.106.147"
                className="w-full bg-[#0e0e0f] border border-[var(--color-border-subtle)] rounded-sm px-3 py-2 text-sm text-gray-200 focus:outline-none focus:border-blue-500"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-[13px] font-medium text-gray-400">SSH Username</label>
              <input
                type="text" name="vps_user" value={settings.vps_user} onChange={handleChange}
                placeholder="root"
                className="w-full bg-[#0e0e0f] border border-[var(--color-border-subtle)] rounded-sm px-3 py-2 text-sm text-gray-200 focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-[13px] font-medium text-gray-400">
                SSH Password{' '}
                {settings.vps_pass_set && <span className="text-green-500 ml-1">(set — enter new value to change)</span>}
              </label>
              <div className="relative">
                <input
                  type={showPass ? 'text' : 'password'}
                  name="vps_pass" value={settings.vps_pass} onChange={handleChange}
                  placeholder={settings.vps_pass_set ? '••••••••' : 'Enter SSH password'}
                  className="w-full bg-[#0e0e0f] border border-[var(--color-border-subtle)] rounded-sm px-3 py-2 pr-10 text-sm text-gray-200 focus:outline-none focus:border-blue-500"
                />
                <button
                  type="button"
                  onClick={() => setShowPass(s => !s)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-300"
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
            <div className="space-y-1.5">
              <label className="text-[13px] font-medium text-gray-400">
                GitHub Token (Personal Access Token){' '}
                {settings.github_token_set && <span className="text-green-500 ml-1">(set)</span>}
              </label>
              <input
                type="password" name="github_token" value={settings.github_token} onChange={handleChange}
                placeholder={settings.github_token_set ? '••••••••••' : 'ghp_...'}
                className="w-full bg-[#0e0e0f] border border-[var(--color-border-subtle)] rounded-sm px-3 py-2 text-sm text-gray-200 focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>
          <div className="flex flex-col gap-2">
            <button
              onClick={runTestVPS}
              disabled={testVPS.loading || !settings.vps_host}
              className="px-4 py-2 w-max bg-[var(--color-surface-input)] hover:bg-[var(--color-border-subtle)] text-gray-300 rounded-sm text-sm border border-[var(--color-border-subtle)] disabled:opacity-50"
            >
              {testVPS.loading ? 'Testing...' : 'Test SSH Connection'}
            </button>
            {testVPS.text && (
              <div className={`text-xs p-3 rounded-sm font-mono whitespace-pre-wrap ${testVPS.success ? 'bg-green-900/20 text-green-400' : 'bg-red-900/20 text-red-400'}`}>
                {testVPS.text}
              </div>
            )}
          </div>
        </section>

        <section className="bg-[var(--color-surface-panel)] border border-[var(--color-border-subtle)] rounded-sm p-6 space-y-4">
          <h2 className="text-base font-semibold text-gray-100 flex items-center gap-2">
            <Bot className="w-5 h-5 text-purple-400" /> AI Configuration
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-[13px] font-medium text-gray-400">AI API URL</label>
              <input
                type="text" name="ai_url" value={settings.ai_url} onChange={handleChange}
                placeholder="https://api.ollama.com/v1"
                className="w-full bg-[#0e0e0f] border border-[var(--color-border-subtle)] rounded-sm px-3 py-2 text-sm text-gray-200 focus:outline-none focus:border-purple-500"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-[13px] font-medium text-gray-400">AI Model</label>
              <select
                name="ai_model" value={settings.ai_model} onChange={handleChange}
                className="w-full bg-[#0e0e0f] border border-[var(--color-border-subtle)] rounded-sm px-3 py-2 text-sm text-gray-200 focus:outline-none focus:border-purple-500"
              >
                <option value="">Default (from env)</option>
                {models.map(m => <option key={m} value={m}>{m}</option>)}
              </select>
            </div>
          </div>
          <div className="flex flex-col gap-2">
            <button
              onClick={runTestAI}
              disabled={testAI.loading}
              className="px-4 py-2 w-max bg-[var(--color-surface-input)] hover:bg-[var(--color-border-subtle)] text-gray-300 rounded-sm text-sm border border-[var(--color-border-subtle)] disabled:opacity-50"
            >
              {testAI.loading ? 'Testing...' : 'Test AI Connection'}
            </button>
            {testAI.text && (
              <div className={`text-xs p-3 rounded-sm font-mono whitespace-pre-wrap ${testAI.success ? 'bg-green-900/20 text-green-400' : 'bg-red-900/20 text-red-400'}`}>
                {testAI.text}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

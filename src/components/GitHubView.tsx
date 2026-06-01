import React, { useState, useEffect } from 'react';
import { GitBranch, GitCommit, GitPullRequest, Search, FolderGit2, Star, CircleDot, Clock, AlertCircle, RefreshCw } from 'lucide-react';

type Tab = 'repositories' | 'issues' | 'pull-requests' | 'commits';

interface Repository {
  id: number;
  name: string;
  full_name: string;
  html_url: string;
  private: boolean;
  description: string | null;
  language: string | null;
  stargazers_count: number;
  updated_at: string;
}

interface Issue {
  id: number;
  html_url: string;
  state: string;
  title: string;
  number: number;
  user: { login: string } | null;
  created_at: string;
}

interface PullRequest {
  id: number;
  html_url: string;
  state: string;
  title: string;
  number: number;
  created_at: string;
}

interface Commit {
  sha: string;
  html_url: string;
  commit: {
    message: string;
    author: {
      name: string;
      date: string;
    } | null;
  } | null;
}

export default function GitHubView() {
  const [activeTab, setActiveTab] = useState<Tab>('repositories');
  const [repos, setRepos] = useState<Repository[]>([]);
  const [issues, setIssues] = useState<Issue[]>([]);
  const [pulls, setPulls] = useState<PullRequest[]>([]);
  const [commits, setCommits] = useState<Commit[]>([]);
  const [selectedRepo, setSelectedRepo] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [isConfigured, setIsConfigured] = useState(true);

  useEffect(() => { loadRepos(); }, []);

  useEffect(() => {
    if (activeTab === 'issues' && issues.length === 0) loadIssues();
    if (activeTab === 'pull-requests' && pulls.length === 0) loadPulls();
    if (activeTab === 'commits' && selectedRepo) loadCommits(selectedRepo);
  }, [activeTab]);

  const api = async (url: string) => {
    const r = await fetch(url);
    const d = await r.json();
    if (!r.ok) throw new Error(d.error || `HTTP ${r.status}`);
    return d;
  };

  const loadRepos = async () => {
    setLoading(true); setError('');
    try {
      const d = await api('/api/github/repos');
      setRepos(d.repos || []);
      if (d.repos?.[0]) setSelectedRepo(d.repos[0].full_name);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      if (msg.includes('GITHUB_TOKEN') || msg.includes('401')) setIsConfigured(false);
      else setError(msg);
    } finally { setLoading(false); }
  };

  const loadIssues = async () => {
    setLoading(true); setError('');
    try { setIssues((await api('/api/github/issues')).issues || []); }
    catch (e: unknown) { setError(e instanceof Error ? e.message : String(e)); } finally { setLoading(false); }
  };

  const loadPulls = async () => {
    setLoading(true); setError('');
    try { setPulls((await api('/api/github/pulls')).pulls || []); }
    catch (e: unknown) { setError(e instanceof Error ? e.message : String(e)); } finally { setLoading(false); }
  };

  const loadCommits = async (fullName: string) => {
    if (!fullName) return;
    setLoading(true); setError('');
    try {
      const [owner, repo] = fullName.split('/');
      setCommits((await api(`/api/github/repos/${owner}/${repo}/commits`)).commits || []);
    } catch (e: unknown) { setError(e instanceof Error ? e.message : String(e)); } finally { setLoading(false); }
  };

  const refresh = () => {
    if (activeTab === 'repositories') loadRepos();
    else if (activeTab === 'issues') loadIssues();
    else if (activeTab === 'pull-requests') loadPulls();
    else loadCommits(selectedRepo);
  };

  if (!isConfigured) {
    return (
      <div className="flex flex-col items-center justify-center h-full bg-[#0e0e0f] text-gray-400 p-8 text-center">
        <FolderGit2 className="w-16 h-16 mb-4 text-gray-600" />
        <h2 className="text-xl font-medium text-gray-200 mb-2">GitHub Not Configured</h2>
        <p className="text-sm max-w-md">
          Set the <code className="bg-[var(--color-surface-input)] px-1 rounded text-blue-400">GITHUB_TOKEN</code> environment variable on the VPS to connect your GitHub account.
        </p>
      </div>
    );
  }

  const tabs = [
    { id: 'repositories' as Tab, label: 'Repositories', icon: <FolderGit2 className="w-4 h-4" />, count: repos.length || undefined },
    { id: 'issues' as Tab, label: 'Issues', icon: <CircleDot className="w-4 h-4" />, count: issues.length || undefined },
    { id: 'pull-requests' as Tab, label: 'Pull Requests', icon: <GitPullRequest className="w-4 h-4" />, count: pulls.length || undefined },
    { id: 'commits' as Tab, label: 'Commits', icon: <GitCommit className="w-4 h-4" />, count: commits.length || undefined },
  ];

  const f = search.toLowerCase();

  return (
    <div className="flex flex-col md:flex-row h-full bg-[#0e0e0f] text-gray-300">
      <div className="w-full md:w-52 bg-[var(--color-surface-panel)] border-b md:border-b-0 md:border-r border-[var(--color-border-subtle)] flex md:flex-col shrink-0 overflow-x-auto no-scrollbar md:pt-4">
        <div className="hidden md:block px-4 pb-4 border-b border-[var(--color-border-subtle)] mb-2">
          <h2 className="font-semibold text-gray-100 flex items-center gap-2">
            <FolderGit2 className="w-4 h-4 text-blue-500" /> GitHub
          </h2>
        </div>
        <nav className="flex md:flex-col md:space-y-1 md:px-3 p-2 md:p-0 flex-row gap-2 whitespace-nowrap min-w-max">
          {tabs.map(t => (
            <button
              key={t.id} onClick={() => setActiveTab(t.id)}
              className={`flex items-center justify-between px-3 py-2 rounded-sm text-sm transition-colors ${activeTab === t.id ? 'bg-blue-600/10 text-blue-400 font-medium' : 'text-gray-400 hover:bg-[var(--color-surface-input)] hover:text-gray-200'}`}
            >
              <div className="flex items-center gap-2.5">{t.icon}{t.label}</div>
              {t.count !== undefined && (
                <span className="hidden md:inline-block bg-[var(--color-surface-input)] text-gray-400 text-xs px-2 py-0.5 rounded-full md:ml-3">{t.count}</span>
              )}
            </button>
          ))}
        </nav>
      </div>

      <div className="flex-1 flex flex-col overflow-hidden">
        <div className="h-14 bg-[var(--color-surface-panel)] border-b border-[var(--color-border-subtle)] flex items-center px-6 gap-4 shrink-0">
          <div className="flex bg-[#0e0e0f] border border-[var(--color-border-subtle)] rounded-md px-3 py-1.5 items-center gap-2 text-gray-400 flex-1 max-w-md">
            <Search className="w-4 h-4" />
            <input
              type="text" placeholder={`Search ${activeTab}...`} value={search}
              onChange={e => setSearch(e.target.value)}
              className="bg-transparent outline-none w-full text-sm text-gray-100 placeholder-gray-500"
            />
          </div>
          {activeTab === 'commits' && repos.length > 0 && (
            <select
              value={selectedRepo}
              onChange={e => { setSelectedRepo(e.target.value); loadCommits(e.target.value); }}
              className="bg-[var(--color-surface-input)] border border-[var(--color-border-subtle)] text-gray-300 text-sm rounded-md px-2 py-1.5"
            >
              {repos.map(r => <option key={r.id} value={r.full_name}>{r.name}</option>)}
            </select>
          )}
          <button onClick={refresh} className="p-2 text-gray-500 hover:text-gray-300">
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {error && (
            <div className="mb-4 bg-red-500/10 border border-red-500/20 p-4 rounded-sm flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
              <p className="text-sm text-red-400">{error}</p>
            </div>
          )}
          {loading && (
            <div className="flex items-center justify-center h-48 text-gray-500">
              <RefreshCw className="w-5 h-5 animate-spin mr-2" /> Loading...
            </div>
          )}

          {!loading && activeTab === 'repositories' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {repos.filter(r => r.name?.toLowerCase().includes(f)).map(repo => (
                <div key={repo.id} className="bg-[var(--color-surface-panel)] border border-[var(--color-border-subtle)] rounded-sm p-5 hover:border-blue-500/40 transition-colors">
                  <div className="flex items-start justify-between mb-2">
                    <a href={repo.html_url} target="_blank" rel="noopener noreferrer"
                      className="font-semibold text-blue-400 hover:underline truncate max-w-[75%]">{repo.name}</a>
                    <span className="text-[10px] uppercase bg-[var(--color-surface-input)] text-gray-400 px-2 py-0.5 rounded-full">
                      {repo.private ? 'Private' : 'Public'}
                    </span>
                  </div>
                  <p className="text-sm text-gray-400 line-clamp-2 mb-3">{repo.description || 'No description'}</p>
                  <div className="flex items-center gap-4 text-xs text-gray-500">
                    {repo.language && (
                      <span className="flex items-center gap-1">
                        <span className="w-2.5 h-2.5 rounded-full bg-yellow-400 inline-block" />{repo.language}
                      </span>
                    )}
                    <span className="flex items-center gap-1"><Star className="w-3.5 h-3.5" />{repo.stargazers_count}</span>
                    <span className="flex items-center gap-1"><Clock className="w-3.5 h-3.5" />{new Date(repo.updated_at).toLocaleDateString()}</span>
                  </div>
                </div>
              ))}
              {repos.filter(r => r.name?.toLowerCase().includes(f)).length === 0 && !loading && (
                <Empty label="No repositories found" />
              )}
            </div>
          )}

          {!loading && activeTab === 'issues' && (
            <div className="space-y-3">
              {issues.filter(i => i.title?.toLowerCase().includes(f)).map(issue => (
                <div key={issue.id} className="bg-[var(--color-surface-panel)] border border-[var(--color-border-subtle)] rounded-sm p-4 flex items-start gap-4 hover:border-blue-500/30 transition-colors">
                  <CircleDot className={`w-5 h-5 shrink-0 mt-0.5 ${issue.state === 'open' ? 'text-green-500' : 'text-purple-500'}`} />
                  <div className="flex-1 min-w-0">
                    <a href={issue.html_url} target="_blank" rel="noopener noreferrer"
                      className="font-medium text-gray-200 hover:text-blue-400 block truncate">{issue.title}</a>
                    <div className="flex items-center gap-2 text-xs text-gray-500 mt-1">
                      <span>#{issue.number}</span>
                      <span>·</span>
                      <span>{issue.user?.login}</span>
                      <span>·</span>
                      <span>{new Date(issue.created_at).toLocaleDateString()}</span>
                    </div>
                  </div>
                </div>
              ))}
              {issues.length === 0 && <Empty label="No open issues assigned to you" />}
            </div>
          )}

          {!loading && activeTab === 'pull-requests' && (
            <div className="space-y-3">
              {pulls.filter(p => p.title?.toLowerCase().includes(f)).map(pr => (
                <div key={pr.id} className="bg-[var(--color-surface-panel)] border border-[var(--color-border-subtle)] rounded-sm p-4 flex items-start gap-4 hover:border-blue-500/30 transition-colors">
                  <GitPullRequest className={`w-5 h-5 shrink-0 mt-0.5 ${pr.state === 'open' ? 'text-green-500' : 'text-purple-500'}`} />
                  <div className="flex-1 min-w-0">
                    <a href={pr.html_url} target="_blank" rel="noopener noreferrer"
                      className="font-medium text-gray-200 hover:text-blue-400 block truncate">{pr.title}</a>
                    <div className="flex items-center gap-2 text-xs text-gray-500 mt-1">
                      <span>#{pr.number}</span>
                      <span className={pr.state === 'open' ? 'text-green-400' : 'text-purple-400'}>{pr.state}</span>
                      <span>·</span>
                      <span>{new Date(pr.created_at).toLocaleDateString()}</span>
                    </div>
                  </div>
                </div>
              ))}
              {pulls.length === 0 && <Empty label="No open pull requests" />}
            </div>
          )}

          {!loading && activeTab === 'commits' && (
            <div className="space-y-2">
              {commits.filter(c => (c.commit?.message || '').toLowerCase().includes(f) || c.sha?.includes(f)).map(c => (
                <div key={c.sha} className="bg-[var(--color-surface-panel)] border border-[var(--color-border-subtle)] rounded-sm p-4 flex items-start gap-4 hover:border-blue-500/30 transition-colors">
                  <GitCommit className="w-5 h-5 shrink-0 mt-0.5 text-blue-400" />
                  <div className="flex-1 min-w-0">
                    <a href={c.html_url} target="_blank" rel="noopener noreferrer"
                      className="font-medium text-gray-200 hover:text-blue-400 block truncate">
                      {c.commit?.message?.split('\n')[0]}
                    </a>
                    <div className="flex items-center gap-3 text-xs text-gray-500 mt-1">
                      <code className="font-mono text-blue-400/80 bg-blue-900/20 px-1.5 py-0.5 rounded">{c.sha?.slice(0, 7)}</code>
                      <span>{c.commit?.author?.name}</span>
                      <span>·</span>
                      <span>{c.commit?.author?.date ? new Date(c.commit.author.date).toLocaleDateString() : ''}</span>
                    </div>
                  </div>
                </div>
              ))}
              {commits.length === 0 && selectedRepo && <Empty label="No commits found" />}
              {!selectedRepo && <Empty label="Select a repository above to view commits" />}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Empty({ label }: { label: string }) {
  return (
    <div className="col-span-full py-12 text-center text-gray-600 bg-[var(--color-surface-panel)] rounded-sm border border-[var(--color-border-subtle)] border-dashed">
      {label}
    </div>
  );
}

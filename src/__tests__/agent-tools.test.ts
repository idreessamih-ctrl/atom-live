import { describe, it, expect, vi, beforeAll } from 'vitest';
import { executeTool, getOctokit } from '../lib/agent-tools.ts';

vi.mock('@octokit/rest', () => {
  return {
    Octokit: vi.fn().mockImplementation(function() {
      return {
        repos: {
          listForAuthenticatedUser: vi.fn().mockResolvedValue({ data: [] }),
          listCommits: vi.fn().mockResolvedValue({ data: [] }),
          listBranches: vi.fn().mockResolvedValue({ data: [] })
        },
        users: {
          getAuthenticated: vi.fn().mockResolvedValue({ data: { login: 'mock-user' } })
        }
      };
    })
  };
});

describe('Agent Tools & Executions', () => {
  beforeAll(() => {
    process.env.GITHUB_TOKEN = 'mock-token';
  });

  it('should successfully obtain a mocked Octokit instance', () => {
    const octokit = getOctokit();
    expect(octokit).toBeDefined();
  });

  it('should reject or handle executing non-existent tools', async () => {
    const result = await executeTool('invalid_tool_name', {});
    expect(result).toContain('not found');
  });
});


import { describe, it, expect } from 'vitest';
import GitHubView from '../components/GitHubView.tsx';

describe('GitHubView UI Component', () => {
  it('should be a valid functional React component', () => {
    expect(GitHubView).toBeTypeOf('function');
  });
});

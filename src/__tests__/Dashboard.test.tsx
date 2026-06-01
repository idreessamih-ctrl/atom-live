import { describe, it, expect } from 'vitest';
import Dashboard from '../components/Dashboard.tsx';

describe('Dashboard UI Component', () => {
  it('should be a valid functional React component', () => {
    expect(Dashboard).toBeTypeOf('function');
  });
});

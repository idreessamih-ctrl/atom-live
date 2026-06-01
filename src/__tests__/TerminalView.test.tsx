import { vi, describe, it, expect } from 'vitest';

vi.mock('xterm', () => {
  return {
    Terminal: vi.fn().mockImplementation(() => {
      return {
        loadAddon: vi.fn(),
        open: vi.fn(),
        writeln: vi.fn(),
        write: vi.fn(),
        onData: vi.fn(),
        dispose: vi.fn(),
        element: true,
      };
    }),
  };
});

vi.mock('xterm-addon-fit', () => {
  return {
    FitAddon: vi.fn().mockImplementation(() => {
      return {
        fit: vi.fn(),
        proposeDimensions: vi.fn().mockReturnValue({ cols: 80, rows: 24 }),
      };
    }),
  };
});

import TerminalView from '../components/TerminalView.tsx';

describe('TerminalView UI Component', () => {
  it('should be a valid functional React component', () => {
    expect(TerminalView).toBeTypeOf('function');
  });
});


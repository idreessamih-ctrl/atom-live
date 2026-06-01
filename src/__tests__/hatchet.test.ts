import { describe, it, expect, vi } from 'vitest';
import { hatchet } from '../lib/hatchet.ts';

vi.mock('@hatchet-dev/typescript-sdk', () => {
  return {
    Hatchet: {
      init: vi.fn(() => ({ client: 'mock-hatchet-client' }))
    }
  };
});

describe('Hatchet client initialization', () => {
  it('should initialize successfully or fallback correctly', () => {
    expect(hatchet).toBeDefined();
  });
});

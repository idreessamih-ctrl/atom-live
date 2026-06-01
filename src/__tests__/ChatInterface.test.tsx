import { describe, it, expect } from 'vitest';
import ChatInterface from '../components/ChatInterface.tsx';

describe('ChatInterface UI Component', () => {
  it('should be a valid functional React component', () => {
    expect(ChatInterface).toBeTypeOf('function');
  });
});

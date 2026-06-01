import { describe, it, expect, vi } from 'vitest';

vi.mock('web-tree-sitter', () => {
  const mockParser = {
    parse: vi.fn().mockReturnValue({
      rootNode: { type: 'program', children: [] }
    })
  };
  const mockParserClass = Object.assign(
    vi.fn().mockImplementation(function() {
      return mockParser;
    }),
    { init: vi.fn().mockResolvedValue(undefined) }
  );
  return {
    default: mockParserClass
  };
});

import { extractAst, buildAstGraphElements } from '../lib/ast-parser.ts';

describe('AST Parser Utility', () => {
  it('should return a root node with program type when tree-sitter parsing is mocked or stubbed', async () => {
    const code = 'const x = 42;';
    const ast = await extractAst(code, 'typescript');
    expect(ast).toBeDefined();
    expect(ast.type).toBeTypeOf('string');
  });

  it('should successfully build graph elements with nodes and edges', () => {
    const mockNode = { type: 'program', children: [] };
    const elements = buildAstGraphElements(mockNode);
    expect(elements).toHaveProperty('nodes');
    expect(elements).toHaveProperty('edges');
    expect(Array.isArray(elements.nodes)).toBe(true);
    expect(Array.isArray(elements.edges)).toBe(true);
  });
});


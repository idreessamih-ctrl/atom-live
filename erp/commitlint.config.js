module.exports = {
  extends: ['@commitlint/config-conventional'],
  rules: {
    'type-enum': [
      2,
      'always',
      [
        'feat',     // New feature
        'fix',      // Bug fix
        'docs',     // Documentation
        'style',    // Formatting
        'refactor', // Code restructuring
        'perf',     // Performance
        'test',     // Tests
        'build',    // Build system
        'ci',       // CI/CD
        'chore',    // Maintenance
        'revert',   // Revert changes
        'security', // Security fixes
      ],
    ],
    'scope-enum': [
      2,
      'always',
      [
        'core',
        'hr',
        'finance',
        'inventory',
        'sales',
        'procurement',
        'manufacturing',
        'projects',
        'auth',
        'api',
        'db',
        'ui',
        'docs',
        'infra',
        'deps',
      ],
    ],
    'subject-case': [2, 'always', 'sentence-case'],
    'subject-max-length': [2, 'always', 100],
    'body-max-line-length': [2, 'always', 200],
    'footer-max-line-length': [2, 'always', 200],
  },
};
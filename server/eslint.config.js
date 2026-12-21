const js = require('@eslint/js');
const globals = require('globals');
const prettier = require('eslint-config-prettier');

module.exports = [
  // Folders ESLint should never check
  { ignores: ['node_modules/', 'coverage/'] },

  // ESLint's recommended rules (catches undefined variables, unreachable code, etc.)
  js.configs.recommended,

  {
    files: ['**/*.js'],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'commonjs',
      // Allow Node globals (process, __dirname) and Jest globals (describe, it, expect)
      globals: { ...globals.node, ...globals.jest },
    },
    rules: {
      // Warn on unused variables, but allow unused "next" and args starting with "_"
      'no-unused-vars': ['warn', { argsIgnorePattern: '^_|^next$' }],
    },
  },

  // Must be last: turns off rules that would conflict with Prettier formatting
  prettier,
];

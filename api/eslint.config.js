import js from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist', 'coverage', 'node_modules'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    rules: {
      // docs/08: no `any`, use unknown + zod
      '@typescript-eslint/no-explicit-any': 'error',
      // Express identifies error handlers by their 4 arguments, so `_next` must stay
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    },
  },
);

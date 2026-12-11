export default [
  { ignores: ['dist/**', 'test-results/**', 'playwright-report/**'] },
  {
    files: ['**/*.{js,mjs}'],
    rules: {
      'no-unused-vars': 'error',
      'no-constant-condition': 'error',
      'no-unreachable': 'error',
      'no-duplicate-imports': 'error',
      'no-dupe-keys': 'error',
      'no-fallthrough': 'error',
      'eqeqeq': 'error',
      'prefer-const': 'error',
    },
  },
];

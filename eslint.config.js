const js = require('@eslint/js');
const tseslint = require('@typescript-eslint/eslint-plugin');
const tsparser = require('@typescript-eslint/parser');
const prettierConfig = require('eslint-config-prettier');
const react = require('eslint-plugin-react');

const tsTypeChecked = {
  languageOptions: {
    parser: tsparser,
    parserOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      project: './tsconfig.json',
      tsconfigRootDir: __dirname,
    },
  },
  plugins: {
    '@typescript-eslint': tseslint,
    react: react,
  },
  rules: {
    ...js.configs.recommended.rules,
    ...react.configs.recommended.rules,
    ...prettierConfig.rules,
    'react/react-in-jsx-scope': 'off',
    // The TypeScript-aware rule below understands enum members; the core
    // rule falsely flags them when referenced via property access.
    'no-unused-vars': 'off',
    '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    '@typescript-eslint/consistent-type-imports': 'warn',
  },
};

module.exports = [
  {
    files: ['src/**/*.{ts,tsx}'],
    ...tsTypeChecked,
    languageOptions: {
      ...tsTypeChecked.languageOptions,
      globals: {
        document: 'writable',
        window: 'readonly',
        navigator: 'readonly',
        Buffer: 'readonly',
        process: 'readonly',
        console: 'readonly',
        btoa: 'readonly',
      },
    },
  },
  {
    files: ['tests/**/*.{ts,tsx}'],
    ...tsTypeChecked,
    languageOptions: {
      ...tsTypeChecked.languageOptions,
      globals: {
        document: 'writable',
        window: 'readonly',
        navigator: 'readonly',
        require: 'readonly',
        process: 'readonly',
        Buffer: 'readonly',
        __dirname: 'readonly',
        __filename: 'readonly',
        globalThis: 'readonly',
        console: 'readonly',
        setTimeout: 'readonly',
        clearTimeout: 'readonly',
        setInterval: 'readonly',
        clearInterval: 'readonly',
      },
    },
  },
  {
    files: ['*.config.ts'],
    languageOptions: {
      parser: tsparser,
      ecmaVersion: 'latest',
      sourceType: 'module',
    },
    plugins: {
      '@typescript-eslint': tseslint,
    },
    rules: {
      ...js.configs.recommended.rules,
      ...prettierConfig.rules,
    },
  },
  {
    ignores: ['dist', 'node_modules', 'src-tauri', 'docs'],
  },
];

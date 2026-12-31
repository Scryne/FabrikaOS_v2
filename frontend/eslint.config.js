import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist', 'src/api/types.gen.ts', 'coverage'] },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      ecmaVersion: 2022,
      globals: { ...globals.browser, ...globals.node },
    },
    plugins: {
      'react-hooks': reactHooks,
      'react-refresh': reactRefresh,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
      // antd message.* mesaj kapanınca çözülen bir söz döndürür. Mutasyon geri çağrısından dönerse
      // TanStack onu bekler: düğme ~3 sn "yükleniyor"da kalır, bu sürede yapılan tıklama yutulur.
      'no-restricted-syntax': [
        'error',
        {
          selector: "ArrowFunctionExpression > CallExpression.body[callee.object.name='message']",
          message: 'Geri çağrı mesajın sözünü döndürmesin: `void message...` yazın.',
        },
      ],
    },
  },
);

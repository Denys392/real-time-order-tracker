import js from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist', 'node_modules', 'coverage', '.dependency-cruiser.cjs'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['src/modules/**/*.ts'],
    rules: {
      'no-restricted-imports': 'off',
      '@typescript-eslint/no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: 'pg',
              message: 'Usa getExecutor() de shared/database. Solo se permiten imports de tipos.',
              allowTypeImports: true,
            },
          ],
          patterns: [
            {
              group: ['**/config/database*'],
              message: 'Los módulos no importan el pool. Usa getExecutor().',
            },
          ],
        },
      ],
    },
  },
);

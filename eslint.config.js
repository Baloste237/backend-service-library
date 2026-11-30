import js from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['**/dist/**', '**/node_modules/**', '**/coverage/**'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    rules: { '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }] },
  },
  {
    // Règle « aucune dépendance à un projet » : un paquet ne sort pas de son dossier
    // et n'importe d'un autre paquet que son API publique (@loicst237/<nom>).
    files: ['packages/**/src/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: ['../../*', '**/packages/**'], message: "Import hors du paquet interdit : passez par l'API publique @loicst237/<nom>." },
            { group: ['@loicst237/*/src/*', '@loicst237/*/dist/*'], message: 'Import profond interdit : utilisez la racine du paquet.' },
          ],
        },
      ],
    },
  },
);

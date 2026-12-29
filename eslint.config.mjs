import nextCoreWebVitals from 'eslint-config-next/core-web-vitals'
import tseslint from 'typescript-eslint'

export default tseslint.config(
  ...nextCoreWebVitals,
  {
    ignores: ['src/generated/**', '.next/**', 'node_modules/**', 'dist/**', 'prisma/seed.ts'],
  },
  {
    plugins: {
      '@typescript-eslint': tseslint.plugin,
    },
    rules: {
      '@typescript-eslint/no-explicit-any': 'warn',
      '@typescript-eslint/explicit-function-return-type': 'off',
      'react-hooks/exhaustive-deps': 'warn',
    },
  }
)

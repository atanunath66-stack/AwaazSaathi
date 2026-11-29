import securityRules from '@firebase/eslint-plugin-security-rules';

export default [
  {
    ignores: ['dist/**/*', 'node_modules/**/*', 'backend_fastapi/**/*'],
  },
  securityRules.configs['flat/recommended'],
];

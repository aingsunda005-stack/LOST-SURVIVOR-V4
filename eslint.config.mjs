import firebaseRulesPlugin from '@firebase/eslint-plugin-security-rules';

export default [
  {
    ignores: ['dist/**/*', 'node_modules/**/*', 'LastSurvivor/**/*'],
  },
  firebaseRulesPlugin.configs['flat/recommended'],
];

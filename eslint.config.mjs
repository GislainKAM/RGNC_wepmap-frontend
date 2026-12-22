import next from 'eslint-config-next/core-web-vitals'
import typescript from 'eslint-config-next/typescript'

const config = [
  { ignores: ['.next/**', 'node_modules/**', 'next-env.d.ts'] },
  ...next,
  ...typescript,
  {
    rules: {
      // OpenLayers est chargé à la demande : ses types ne suivent pas toujours.
      '@typescript-eslint/no-explicit-any': 'off',
      // Les apostrophes du français sont du texte ordinaire.
      'react/no-unescaped-entities': 'off',
    },
  },
]

export default config

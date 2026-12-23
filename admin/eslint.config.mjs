import next from 'eslint-config-next/core-web-vitals'
import typescript from 'eslint-config-next/typescript'

const config = [
  ...next,
  ...typescript,
  { ignores: ['.next/**', '.next-e2e/**', 'next-env.d.ts'] },
  // pictures come from the media API at the right size already
  { rules: { '@next/next/no-img-element': 'off' } },
]

export default config

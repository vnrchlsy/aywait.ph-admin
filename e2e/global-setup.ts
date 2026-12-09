import { execSync } from 'node:child_process'

export default function globalSetup() {
  execSync(
    'pnpm --dir ../aywait.ph-backend db:reset && pnpm --dir ../aywait.ph-backend dev:users',
    { stdio: 'inherit' },
  )
}

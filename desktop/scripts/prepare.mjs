// 웹 대시보드(Hono 서버 + 정적 파일)를 데스크톱 앱 폴더로 번들링
import { build } from 'esbuild'
import { cpSync, mkdirSync, rmSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, '..', '..') // webapp/
const out = join(here, '..', 'app')

rmSync(join(out, 'public'), { recursive: true, force: true })
mkdirSync(join(out, 'public'), { recursive: true })
cpSync(join(root, 'public', 'static'), join(out, 'public', 'static'), { recursive: true })

await build({
  entryPoints: [join(root, 'src', 'index.tsx')],
  outfile: join(out, 'server.cjs'),
  bundle: true,
  platform: 'node',
  format: 'cjs',
  target: 'node20',
  jsx: 'automatic',
  jsxImportSource: 'hono/jsx',
  nodePaths: [join(root, 'node_modules')],
  logLevel: 'warning'
})
console.log('✓ app/server.cjs + app/public/static 준비 완료')

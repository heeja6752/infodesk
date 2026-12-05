// wallpaper-helper.exe 를 소스(native/WallpaperHelper.cs)에서 빌드
//  - Windows : .NET Framework 기본 내장 csc.exe 사용 (별도 설치 불필요)
//  - Linux/macOS : Mono 의 mcs 사용 (sudo apt install mono-mcs)
// 사용법: node scripts/build-helper.mjs [--if-missing]
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const src = join(here, '..', 'native', 'WallpaperHelper.cs')
const outDir = join(here, '..', 'resources')
const out = join(outDir, 'wallpaper-helper.exe')

if (process.argv.includes('--if-missing') && existsSync(out)) {
  console.log('✓ wallpaper-helper.exe 이미 있음 (건너뜀)')
  process.exit(0)
}
mkdirSync(outDir, { recursive: true })

function findCompiler() {
  if (process.platform === 'win32') {
    const win = process.env.WINDIR || 'C:\\Windows'
    for (const fw of ['Framework64', 'Framework']) {
      const p = join(win, 'Microsoft.NET', fw, 'v4.0.30319', 'csc.exe')
      if (existsSync(p)) return { cmd: p, style: 'csc' }
    }
  }
  try { execFileSync('mcs', ['--version'], { stdio: 'ignore' }); return { cmd: 'mcs', style: 'mcs' } } catch {}
  try { execFileSync('csc', ['-help'], { stdio: 'ignore' }); return { cmd: 'csc', style: 'csc' } } catch {}
  return null
}

const c = findCompiler()
if (!c) {
  console.error('✗ C# 컴파일러를 찾지 못했습니다. Windows(.NET Framework 4.x) 또는 Mono(mcs)가 필요합니다.')
  process.exit(1)
}
const args = c.style === 'mcs'
  ? ['-target:exe', '-platform:anycpu', '-optimize+', '-r:System.dll', `-out:${out}`, src]
  : ['/nologo', '/target:exe', '/platform:anycpu', '/optimize+', '/r:System.dll', `/out:${out}`, src]
execFileSync(c.cmd, args, { stdio: 'inherit' })
console.log(`✓ ${out} 빌드 완료 (${c.style})`)

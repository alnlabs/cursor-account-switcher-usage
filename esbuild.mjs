import * as esbuild from 'esbuild'
import { copyFileSync, mkdirSync } from 'node:fs'

const watch = process.argv.includes('--watch')

const ctx = await esbuild.context({
  entryPoints: ['src/extension.ts'],
  bundle: true,
  platform: 'node',
  target: 'node22',
  outfile: 'dist/extension.cjs',
  external: ['vscode'],
  format: 'cjs',
  sourcemap: watch,
  minify: !watch,
  logLevel: 'info',
  plugins: [
    {
      name: 'copy-switch-helper',
      setup(build) {
        build.onEnd(() => {
          mkdirSync('dist', { recursive: true })
          copyFileSync('scripts/cursor-db.cjs', 'dist/cursor-db.cjs')
          copyFileSync('scripts/apply-switch.cjs', 'dist/apply-switch.cjs')
        })
      },
    },
  ],
})

if (watch) {
  await ctx.watch()
} else {
  await ctx.rebuild()
  await ctx.dispose()
}

// Bundles the background service worker (src/background/background.ts)
// next to the Angular build output. Usage:
//   node scripts/build-background.mjs [--dev] [--watch]
import { context } from 'esbuild';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const args = new Set(process.argv.slice(2));
const dev = args.has('--dev') || args.has('--watch');

const ctx = await context({
  absWorkingDir: root,
  entryPoints: ['src/background/background.ts'],
  outfile: 'dist/applymeter/browser/background.js',
  bundle: true,
  format: 'iife',
  platform: 'browser',
  target: 'chrome120',
  minify: !dev,
  sourcemap: dev ? 'inline' : false,
  legalComments: 'none',
  logLevel: 'info',
});

if (args.has('--watch')) {
  await ctx.watch();
} else {
  await ctx.rebuild();
  await ctx.dispose();
}

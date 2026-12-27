// Bundles the app into dist/app; with --package, into an .ipk as well.
//
// A plain script rather than Vite: the TV loads the page from a file, where module scripts and
// code splitting are blocked.
import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { cpSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url)), at = (...p) => join(here, ...p);
const { version } = JSON.parse(readFileSync(at('package.json'), 'utf8'));

rmSync(at('dist'), { recursive: true, force: true });
cpSync(at('public'), at('dist/app'), { recursive: true });

await build({
  entryPoints: { app: at('src/main.tsx') }, outdir: at('dist/app'),
  bundle: true, minify: true, format: 'iife', target: 'chrome108', jsx: 'automatic', logLevel: 'warning',
  loader: { '.woff2': 'dataurl', '.woff': 'empty' },
  // The files shared from client/ would otherwise bring in its own copy of React.
  alias: { react: at('node_modules/react'), 'react-dom': at('node_modules/react-dom') },
  define: {
    'process.env.NODE_ENV': '"production"',
    __VERSION__: JSON.stringify(version),
    // Set DAAG_SERVER to build an app that doesn't ask for the server's address.
    __SERVER__: JSON.stringify((process.env.DAAG_SERVER ?? '').replace(/\/+$/, '')),
  },
});

writeFileSync(at('dist/app/appinfo.json'), JSON.stringify({
  id: 'com.dayataglance.lg', version, vendor: 'Day at a Glance', type: 'web', main: 'index.html', title: 'Day at a Glance',
  icon: 'icon80.png', largeIcon: 'icon130.png', resolution: '1920x1080', disableBackHistoryAPI: true,
  // A gallery app: the TV's screensaver waits 30 minutes instead of a few.
  screenSaverProperties: { preferredType: 3 }, useGalleryMode: true,
}, null, 2));

if (process.argv.includes('--package')) {
  // LG's CLI is large and used by nothing else here, so it is not a dependency: name one with ARES_PACKAGE.
  const ares = process.env.ARES_PACKAGE, args = ['--no-minify', '--outdir', at('dist'), at('dist/app')];
  if (ares) execFileSync(ares, args, { stdio: 'inherit' });
  else execFileSync('npx', ['--yes', '--package=@webos-tools/cli@3.2.6', 'ares-package', ...args], { stdio: 'inherit' });
}

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const tmpDir = path.join(rootDir, '.singlefile-tmp');

fs.mkdirSync(tmpDir, { recursive: true });

// Locate esbuild bundled with Vite/node_modules
const esbuildBin = path.join(
  rootDir,
  'node_modules',
  '.bin',
  process.platform === 'win32' ? 'esbuild.cmd' : 'esbuild',
);

execFileSync(
  process.platform === 'win32' ? 'cmd.exe' : esbuildBin,
  process.platform === 'win32'
    ? [
        '/c',
        esbuildBin,
        path.join(rootDir, 'src', 'main.ts'),
        '--bundle',
        '--format=iife',
        '--target=es2022',
        '--minify',
        `--outfile=${path.join(tmpDir, 'bundle.js')}`,
      ]
    : [
        path.join(rootDir, 'src', 'main.ts'),
        '--bundle',
        '--format=iife',
        '--target=es2022',
        '--minify',
        `--outfile=${path.join(tmpDir, 'bundle.js')}`,
      ],
  { stdio: 'inherit', cwd: rootDir },
);

const jsRaw = fs.readFileSync(path.join(tmpDir, 'bundle.js'), 'utf8');
const cssRaw = fs.readFileSync(path.join(tmpDir, 'bundle.css'), 'utf8');
let html = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');

// Escape closing script tags inside bundled JS string literals so HTML parser never terminates early
const safeJs = jsRaw.replace(/<\/script>/gi, '<\\/script>');
const safeCss = cssRaw.replace(/<\/style>/gi, '<\\/style>');

// Inject inline CSS into </head> and replace module script with inline classic IIFE script (works via file://!)
// IMPORTANT: pass replacer functions so '$' sequences in minified JS/CSS are never treated as regex backreferences.
html = html.replace('</head>', () => `    <style>\n${safeCss}\n    </style>\n  </head>`);
html = html.replace(
  /<script\s+type="module"\s+src="\/src\/main\.ts"><\/script>/,
  () => `<script>\n${safeJs}\n    </script>`,
);

const outPath = path.join(rootDir, '冬日水晶球童话圣诞树.html');
fs.writeFileSync(outPath, html, 'utf8');

// Cleanup temp folder
fs.rmSync(tmpDir, { recursive: true, force: true });

const sizeKB = (fs.statSync(outPath).size / 1024).toFixed(1);
console.log(`Built standalone single-file HTML: ${outPath} (${sizeKB} KB)`);

'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const output = path.join(root, 'build', 'app');
fs.rmSync(output, { recursive: true, force: true });
const compiler = path.join(root, 'node_modules', 'typescript', 'bin', 'tsc');
const extraArgs = process.argv.includes('--no-sourcemap') ? ['--sourceMap', 'false'] : [];
const result = spawnSync(process.execPath, [compiler, '--project', path.join(root, 'tsconfig.json'), ...extraArgs], { cwd: root, stdio: 'inherit' });
if (result.error) throw result.error;
if (result.status !== 0) process.exit(result.status ?? 1);
const renderer = spawnSync(process.execPath, [compiler, '--project', path.join(root, 'tsconfig.renderer.json'), ...extraArgs], { cwd: root, stdio: 'inherit' });
if (renderer.error) throw renderer.error;
if (renderer.status !== 0) process.exit(renderer.status ?? 1);
for (const file of ['index.html', 'style.css']) fs.copyFileSync(path.join(root, 'src', file), path.join(output, file));
require('./build-manual-index').buildManualIndex(output);
// pdf.js da página de conversa (leitura de PDF anexado no navegador); ver vendor/pdfjs/README.md
fs.cpSync(path.join(root, 'vendor', 'pdfjs'), path.join(output, 'vendor', 'pdfjs'), { recursive: true });

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const srcDir = path.join(root, 'src');
const docsDir = path.join(root, 'docs');

function walk(dir, relBase = '') {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files = [];
  for (const e of entries) {
    const rel = path.join(relBase, e.name);
    const full = path.join(dir, e.name);
    if (e.isDirectory()) {
      files.push(...walk(full, rel));
    } else if (e.isFile()) {
      files.push({ rel, full });
    }
  }
  return files;
}

fs.rmSync(docsDir, { recursive: true, force: true });
fs.mkdirSync(docsDir, { recursive: true });

let totalBytes = 0;
const files = walk(srcDir);
for (const file of files) {
  const raw = fs.readFileSync(file.full, 'utf8');
  const normalized = raw.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
  // Keep src normalized to pure UTF-8 LF as well
  if (normalized !== raw) {
    fs.writeFileSync(file.full, normalized, 'utf8');
  }
  const dest = path.join(docsDir, file.rel);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, normalized, 'utf8');
  totalBytes += Buffer.byteLength(normalized, 'utf8');
}

const kb = (totalBytes / 1024).toFixed(2);
console.log(`Synced ${files.length} files from src/ -> docs/ (${totalBytes} bytes / ${kb} KB)`);
if (totalBytes >= 153600) {
  console.error(`FAIL: docs/ payload (${kb} KB) exceeds 150 KB budget!`);
  process.exit(1);
}

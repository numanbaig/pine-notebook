/**
 * App icons were exported as RGB without alpha; near-white pixels read as a solid
 * white plate in the Dock and in the UI. This script writes RGBA with white made transparent.
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { PNG } from 'pngjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, '..');

function processFile(relPath) {
  const filePath = path.join(root, relPath);
  const buf = fs.readFileSync(filePath);
  const png = PNG.sync.read(buf);
  const { width, height, data } = png;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (width * y + x) << 2;
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      const spread = max - min;
      // Drop achromatic near-white (Dock / export plate) but keep tinted logo pixels.
      const isNearWhitePlate = spread <= 14 && min >= 228;
      data[i + 3] = isNearWhitePlate ? 0 : 255;
    }
  }
  const out = PNG.sync.write(png);
  fs.writeFileSync(filePath, out);
  console.log('OK', relPath);
}

for (const p of ['resources/icon.png', 'public/icon.png']) {
  processFile(p);
}

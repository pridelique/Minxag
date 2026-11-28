// Converts painted scenes in design/art/ into small WebP files in public/art/.
// Usage: node scripts/optimize-art.mjs
// Each source file name (without extension) becomes the scene name, e.g. meadow.jpg -> public/art/meadow.webp
import sharp from 'sharp';
import { readdir, mkdir, stat } from 'node:fs/promises';
import { join, parse } from 'node:path';

const SRC = 'design/art';
const OUT = 'public/art';
await mkdir(OUT, { recursive: true });

for (const f of await readdir(SRC)) {
  const { name, ext } = parse(f);
  if (!/\.(png|jpe?g|webp)$/i.test(ext)) continue;
  const input = join(SRC, f);
  // Full size for wide screens, plus a small one for phones.
  for (const [suffix, width, quality] of [['', 1920, 72], ['-sm', 900, 70]]) {
    const out = join(OUT, `${name}${suffix}.webp`);
    await sharp(input).resize({ width, withoutEnlargement: true }).webp({ quality, effort: 6 }).toFile(out);
    console.log(`${out}  ${Math.round((await stat(out)).size / 1024)} KB`);
  }
}

// Erzeugt die App-Icons (PNG + SVG) ohne externe Abhängigkeiten.
// Motiv: limettengrüner Ring (3/4 geschlossen) auf dunklem Grund – wie der Kalorienring.
// Aufruf: npm run icons
import { writeFileSync, mkdirSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const OUT = new URL('../public/icons/', import.meta.url);
mkdirSync(OUT, { recursive: true });

const BG = [0x0e, 0x10, 0x14];
const TRACK = [0x2a, 0x2f, 0x3a];
const LIME = [0xc8, 0xf1, 0x35];

const crcTable = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function png(size, pixel) {
  const raw = Buffer.alloc((size * 3 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 3 + 1)] = 0;
    for (let x = 0; x < size; x++) {
      const [r, g, b] = pixel(x, y);
      const o = y * (size * 3 + 1) + 1 + x * 3;
      raw[o] = r; raw[o + 1] = g; raw[o + 2] = b;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0))
  ]);
}
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));

// scale: Anteil des Rings an der Icongröße (maskable braucht mehr Rand)
function draw(size, scale) {
  const c = size / 2;
  const R = (size * scale) / 2;
  const w = R * 0.26;
  const SS = 4; // Supersampling
  return png(size, (x, y) => {
    let lime = 0, track = 0;
    for (let sy = 0; sy < SS; sy++) for (let sx = 0; sx < SS; sx++) {
      const px = x + (sx + 0.5) / SS - c;
      const py = y + (sy + 0.5) / SS - c;
      const d = Math.hypot(px, py);
      if (Math.abs(d - (R - w / 2)) <= w / 2) {
        // Winkel ab 12 Uhr im Uhrzeigersinn
        let a = Math.atan2(px, -py);
        if (a < 0) a += Math.PI * 2;
        if (a <= Math.PI * 1.5) lime++; else track++;
      }
    }
    const n = SS * SS;
    let col = mix(BG, TRACK, track / n);
    col = mix(col, LIME, lime / n);
    return col;
  });
}

writeFileSync(new URL('icon-192.png', OUT), draw(192, 0.72));
writeFileSync(new URL('icon-512.png', OUT), draw(512, 0.72));
writeFileSync(new URL('maskable-512.png', OUT), draw(512, 0.56));
writeFileSync(
  new URL('icon.svg', OUT),
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#0E1014"/><circle cx="32" cy="32" r="20" fill="none" stroke="#2A2F3A" stroke-width="7"/><path d="M32 12 A20 20 0 1 1 12 32" fill="none" stroke="#C8F135" stroke-width="7"/></svg>`
);
console.log('Icons erzeugt in public/icons/');

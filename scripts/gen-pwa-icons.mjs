import sharp from "sharp";
import { mkdirSync } from "node:fs";
import path from "node:path";

// Gera os ícones do PWA "ALDAK Tecnologia" — identidade da marca:
// fundo navy (#000b44) com a marca de ondas de sinal em branco.
const OUT = path.resolve(process.cwd(), "public/icons");
mkdirSync(OUT, { recursive: true });

const glyph = `
  <circle cx="200" cy="330" r="44" fill="#ffffff"/>
  <g stroke="#ffffff" stroke-width="38" fill="none" stroke-linecap="round">
    <path d="M200 216 A 114 114 0 0 1 314 330"/>
    <path d="M200 102 A 228 228 0 0 1 428 330"/>
  </g>
`;

const regular = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="112" fill="#000b44"/>
  ${glyph}
</svg>`;

// Maskable: fundo sangrado total e glifo reduzido (zona segura de 80%)
const maskable = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <rect width="512" height="512" fill="#000b44"/>
  <g transform="translate(256 242) scale(0.68) translate(-256 -242)">
    ${glyph}
  </g>
</svg>`;

const png = (svg) => sharp(Buffer.from(svg)).png();

await png(regular).resize(192, 192).toFile(path.join(OUT, "icon-192.png"));
await png(regular).resize(512, 512).toFile(path.join(OUT, "icon-512.png"));
await png(maskable).resize(512, 512).toFile(path.join(OUT, "icon-maskable-512.png"));
await png(regular).resize(180, 180).toFile(path.resolve(process.cwd(), "public/apple-touch-icon.png"));

console.log("Ícones PWA ALDAK Tecnologia gerados em public/icons");

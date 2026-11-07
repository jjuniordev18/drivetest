import sharp from "sharp";
import { mkdirSync } from "node:fs";
import path from "node:path";

// ---------------------------------------------------------------------------
// Gera os ativos de marca usados pelo app:
//   public/brand/aldak-logo.png          - logotipo ALDAK (cores originais)
//   public/brand/aldak-logo-branco.png   - variante clara (tela de bloqueio)
//   public/brand/aldak-logo-navy.png     - variante navy (fundos claros)
//   public/brand/aldak-fundo.jpg         - arte institucional de fundo
//
// Origem: upload/aldak 1.jpg (material institucional enviado pelo cliente).
// ---------------------------------------------------------------------------

const SRC = path.resolve(process.cwd(), "upload/aldak 1.jpg");
const OUT = path.resolve(process.cwd(), "public/brand");
mkdirSync(OUT, { recursive: true });

// Recorte da marca no canto superior esquerdo da arte original.
const LOGO = { left: 28, top: 22, width: 360, height: 108 };

// Discriminadores de tinta.
const INK_CHROMA = 40; // marca azul saturada
const PAPER_LUM = 195; // papel (fundo claro da arte)
const INK_LUM = 85; // texto cinza escuro

// Limiar + rampa estreita: evita o "haze" (retangulo translucido) no fundo.
const ALPHA_CUT = 0.16;
const ALPHA_FULL = 0.42;

/**
 * Extrai a marca da arte original e devolve um PNG RGBA com alpha limpo.
 * @param tint null = preserva as cores originais; [r,g,b] = variante chapada.
 */
async function extractLogo(tint) {
  const { data, info } = await sharp(SRC)
    .extract(LOGO)
    .resize({ width: 720, kernel: "lanczos3" })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const px = info.width * info.height;
  const rgba = Buffer.alloc(px * 4);

  let minX = info.width;
  let minY = info.height;
  let maxX = -1;
  let maxY = -1;

  for (let i = 0; i < px; i++) {
    const r = data[i * info.channels];
    const g = data[i * info.channels + 1];
    const b = data[i * info.channels + 2];

    const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    const chroma = Math.max(r, g, b) - Math.min(r, g, b);

    const byChroma = Math.min(1, chroma / INK_CHROMA);
    const byDarkness = Math.min(
      1,
      Math.max(0, (PAPER_LUM - lum) / (PAPER_LUM - INK_LUM))
    );

    const ink = Math.max(byChroma, byDarkness);
    const alpha =
      ink <= ALPHA_CUT
        ? 0
        : Math.round(
            Math.min(1, (ink - ALPHA_CUT) / (ALPHA_FULL - ALPHA_CUT)) * 255
          );

    rgba[i * 4] = tint ? tint[0] : r;
    rgba[i * 4 + 1] = tint ? tint[1] : g;
    rgba[i * 4 + 2] = tint ? tint[2] : b;
    rgba[i * 4 + 3] = alpha;

    if (alpha > 0) {
      const x = i % info.width;
      const y = Math.floor(i / info.width);
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }

  if (maxX < 0) {
    minX = 0;
    minY = 0;
    maxX = info.width - 1;
    maxY = info.height - 1;
  }

  const PAD = 6;
  const left = Math.max(0, minX - PAD);
  const top = Math.max(0, minY - PAD);
  const width = Math.min(info.width - left, maxX - minX + 1 + PAD * 2);
  const height = Math.min(info.height - top, maxY - minY + 1 + PAD * 2);

  return sharp(rgba, {
    raw: { width: info.width, height: info.height, channels: 4 },
  })
    .extract({ left, top, width, height })
    .png()
    .toBuffer();
}

// Versão principal: cores originais da marca.
await sharp(await extractLogo(null)).toFile(path.join(OUT, "aldak-logo.png"));

// Variante branca — legível sobre o fundo navy da tela de bloqueio.
await sharp(await extractLogo([255, 255, 255])).toFile(
  path.join(OUT, "aldak-logo-branco.png")
);

// Variante navy — legível sobre fundos claros (cabeçalho no tema claro).
await sharp(await extractLogo([0, 11, 68])).toFile(
  path.join(OUT, "aldak-logo-navy.png")
);

// ---------------------------------------------------------------------------
// Arte de fundo — duas variantes.
//
// 1) aldak-fundo.jpg  -> arte original suavizada (usada no app principal,
//    tema claro). Desaturada + borrada, apenas como marca d'agua.
//
// 2) aldak-fundo-escuro.jpg -> versao "dark mode" da arte (usada na tela de
//    bloqueio). A arte original e uma pagina institucional de fundo BRANCO com
//    texto escuro. Invertemos a luminancia: papel -> navy do app, texto ->
//    claro. Assim a arte fica discreta, visivel, com os textos dela legiveis
//    E o texto branco do app tambem, porque o fundo e escuro.
// ---------------------------------------------------------------------------
const BG_WIDTH = 1920;
const srcMeta = await sharp(SRC).metadata();
const BG_HEIGHT = Math.round((srcMeta.height / srcMeta.width) * BG_WIDTH);

// 1) Variante clara (app principal).
await sharp(SRC)
  .resize({ width: 1400, kernel: "lanczos3" })
  .modulate({ saturation: 0.25, brightness: 1.06 })
  .blur(6)
  .jpeg({ quality: 72, progressive: true })
  .toFile(path.join(OUT, "aldak-fundo.jpg"));

// 2) Variante dark mode (tela de bloqueio).
const NAVY = [0, 11, 68];
const LIGHT = [226, 234, 246]; // branco levemente azulado (texto sobre navy)
const BG_PAPER_LUM = 200; // luminância do papel na arte original
const BG_TEXT_LUM = 70; // luminância do texto escuro na arte original
const CHROMA_KEEP = 28; // acima disso preservamos o tom da marca

const art = await sharp(SRC)
  .resize({ width: BG_WIDTH, kernel: "lanczos3" })
  .ensureAlpha()
  .raw()
  .toBuffer({ resolveWithObject: true });

const px = art.info.width * art.info.height;
const out = Buffer.alloc(px * 4);

for (let i = 0; i < px; i++) {
  const r = art.data[i * art.info.channels];
  const g = art.data[i * art.info.channels + 1];
  const b = art.data[i * art.info.channels + 2];

  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const chroma = Math.max(r, g, b) - Math.min(r, g, b);

  // 1 no texto escuro, 0 no papel claro.
  const k = Math.min(
    1,
    Math.max(0, (BG_PAPER_LUM - lum) / (BG_PAPER_LUM - BG_TEXT_LUM))
  );

  if (chroma > CHROMA_KEEP) {
    // Elementos de marca (azul ALDAK, ícones coloridos): mantém o matiz,
    // apenas clareia o suficiente para o fundo navy.
    out[i * 4] = Math.min(255, Math.round(NAVY[0] + k * 1.35 * r));
    out[i * 4 + 1] = Math.min(255, Math.round(NAVY[1] + k * 1.35 * g));
    out[i * 4 + 2] = Math.min(255, Math.round(NAVY[2] + k * 1.35 * b));
  } else {
    // Texto e grafismos neutros: navy -> claro.
    out[i * 4] = Math.round(NAVY[0] + k * (LIGHT[0] - NAVY[0]));
    out[i * 4 + 1] = Math.round(NAVY[1] + k * (LIGHT[1] - NAVY[1]));
    out[i * 4 + 2] = Math.round(NAVY[2] + k * (LIGHT[2] - NAVY[2]));
  }
  out[i * 4 + 3] = 255;
}

await sharp(out, {
  raw: { width: art.info.width, height: art.info.height, channels: 4 },
})
  .modulate({ saturation: 0.9, brightness: 0.92 })
  .jpeg({ quality: 76, progressive: true })
  .toFile(path.join(OUT, "aldak-fundo-escuro.jpg"));

console.log("Ativos de marca gerados em public/brand");

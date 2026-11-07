// ---------------------------------------------------------------------------
// Regenera os fundos institucionais ALDAK.
//
// A arte original (upload/aldak 1.jpg) tem apenas 873x859; ao ser ampliada
// perde definição. Aqui aplicamos realce de bordas (unsharp mask) para a
// linha da arte voltar a ser nítida na tela.
//
// São geradas DUAS variantes a partir do MESMO original:
//
//   aldak-fundo.jpg        → arte CLARA (usada como marca d'água dentro do
//                            app; no tema escuro o CSS inverte e mescla em
//                            "screen", então o arquivo precisa ser claro)
//
//   aldak-fundo-escuro.jpg → arte em TOM GRAFITE (usada na tela de PIN).
//                            Antes esta variante era apenas uma cópia do
//                            arquivo claro — o fundo do login ficava quase
//                            branco com texto claro por cima, sem contraste.
//
// NOTA sobre o sharp: `negate` roda DEPOIS de `linear` dentro do mesmo
// pipeline. Para inverter a luminância e depois remapear para a faixa
// grafite são necessárias duas etapas (dois buffers).
//
// Uso:  node scripts/sharpen-brand-bg.mjs
// ---------------------------------------------------------------------------
import sharp from "sharp";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const BASE = path.join(ROOT, "public", "brand");
const SOURCE = path.join(ROOT, "upload", "aldak 1.jpg");
const WIDTH = 1920;

/** Arte nítida, em cores originais. */
async function crispArt(width = WIDTH) {
  return sharp(SOURCE)
    .resize({ width, kernel: "lanczos3" })
    .sharpen({ sigma: 1.4, m1: 0.6, m2: 2.4 })
    .modulate({ saturation: 1.06 })
    .jpeg({ quality: 88, progressive: true, mozjpeg: true })
    .toBuffer();
}

/**
 * Converte a arte clara em tom grafite:
 *  1) inverte a luminância (papel branco -> escuro, tinta -> clara);
 *  2) remapeia a faixa para o grafite institucional;
 *  3) aplica o matiz azul-aço da marca.
 */
async function graphite(artBuffer, multiplier, offset, tint) {
  const inverted = await sharp(artBuffer).negate().toBuffer();
  let s = sharp(inverted).linear(multiplier, offset);
  if (tint) s = s.tint(tint);
  return s.jpeg({ quality: 88, progressive: true, mozjpeg: true }).toBuffer();
}

if (!fs.existsSync(SOURCE)) {
  console.error(`Arte original não encontrada: ${SOURCE}`);
  console.error("Restaure upload/aldak 1.jpg antes de rodar este script.");
  process.exit(1);
}

const crisp = await crispArt();
fs.writeFileSync(path.join(BASE, "aldak-fundo.jpg"), crisp);

// Grafite azul-aço: fundo escuro e uniforme, com a arte e o logotipo
// legíveis em traço claro — combina com o teclado "glass" da tela de PIN.
const dark = await graphite(crisp, 0.3, 22, "#93A8C6");
fs.writeFileSync(path.join(BASE, "aldak-fundo-escuro.jpg"), dark);

for (const f of ["aldak-fundo.jpg", "aldak-fundo-escuro.jpg"]) {
  const full = path.join(BASE, f);
  const meta = await sharp(full).metadata();
  const st = await sharp(full).stats();
  const ch = st.channels.slice(0, 3).map((c) => Math.round(c.mean));
  const luma = Math.round(0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2]);
  console.log(`${f}  ${meta.width}x${meta.height}  luma=${luma}`);
}

/**
 * Prepara a pasta "standalone" do Next para distribuição.
 *
 * O `next build` com `output: "standalone"` gera um servidor autocontido em
 * `.next/standalone`, mas DEIXA DE FORA duas pastas que o app precisa:
 *
 *   - `.next/static`  → o JavaScript/CSS com hash dos chunks (sem isso a
 *                        página fica sem estilo e sem hydration);
 *   - `public`        → ícones, manifest.json, sw.js (sem isso o PWA não
 *                        instala e não funciona offline).
 *
 * O script original usava `cp -r` (comando Unix) e o `start` usava `bun`:
 * nenhum dos dois existe no Windows padrão. Aqui tudo é feito com Node,
 * então `npm run build` funciona igual no Windows, Linux e macOS.
 */
import { cp, mkdir, rm, stat } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";

const root = process.cwd();
const standalone = path.join(root, ".next", "standalone");
const staticDir = path.join(root, ".next", "static");
const publicDir = path.join(root, "public");

if (!existsSync(standalone)) {
  console.error(
    "Pasta .next/standalone não encontrada. Rode `next build` antes deste passo."
  );
  process.exit(1);
}

async function copyInto(src, dest) {
  if (!existsSync(src)) {
    console.warn(`  ! ignorado (não existe): ${path.relative(root, src)}`);
    return false;
  }
  await rm(dest, { recursive: true, force: true });
  await mkdir(path.dirname(dest), { recursive: true });
  await cp(src, dest, { recursive: true });
  return true;
}

const okStatic = await copyInto(staticDir, path.join(standalone, ".next", "static"));
const okPublic = await copyInto(publicDir, path.join(standalone, "public"));

const sw = path.join(standalone, "public", "sw.js");
if (existsSync(sw)) {
  const s = await stat(sw);
  console.log(`  sw.js pronto (${s.size} bytes)`);
}

console.log("Standalone pronto para distribuição:");
console.log(`  ${path.relative(root, standalone)}`);
console.log(`    .next/static  ${okStatic ? "OK" : "AUSENTE"}`);
console.log(`    public        ${okPublic ? "OK" : "AUSENTE"}`);
console.log("");
console.log("Para servir em produção:  npm start");

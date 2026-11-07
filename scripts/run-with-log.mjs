/**
 * Executa um comando como processo filho e grava a saída em um arquivo de
 * log, ao mesmo tempo que a espelha no console.
 *
 * Substitui o `2>&1 | tee arquivo.log` (Unix) por algo que funciona no
 * Windows, Linux e macOS — sem `tee`, sem `bun`, sem `cross-env`.
 *
 * Uso: node scripts/run-with-log.mjs <arquivo-de-log> <comando> [args...]
 */
import { spawn } from "node:child_process";
import { createWriteStream } from "node:fs";
import path from "node:path";

const [logFile, ...command] = process.argv.slice(2);

if (!logFile || command.length === 0) {
  console.error("Uso: node scripts/run-with-log.mjs <log> <comando> [args...]");
  process.exit(1);
}

const logPath = path.resolve(process.cwd(), logFile);
const log = createWriteStream(logPath, { flags: "a" });

function write(chunk) {
  const text = chunk.toString();
  process.stdout.write(text);
  log.write(text);
}

log.write(`\n===== ${new Date().toISOString()} — ${command.join(" ")} =====\n`);

const child = spawn(command[0], command.slice(1), {
  stdio: ["inherit", "pipe", "pipe"],
  shell: process.platform === "win32",
  env: process.env,
});

child.stdout.on("data", write);
child.stderr.on("data", write);

child.on("error", (err) => {
  write(`\nERRO ao iniciar o processo: ${err.message}\n`);
  log.end();
  process.exit(1);
});

child.on("exit", (code, signal) => {
  log.write(`\n===== encerrado (code=${code} signal=${signal ?? "-"}) =====\n`);
  log.end();
  process.exit(code ?? 0);
});

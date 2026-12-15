"use client";

// ---------------------------------------------------------------------------
// Segurança e privacidade do app de campo.
//
// • Bloqueio por PIN: o PIN NUNCA fica salvo em texto puro — guardamos apenas
//   o SHA-256 (com prefixo de domínio). O PIN de fábrica foi definido pela
//   ALDAK e pode ser trocado em Configurações → Segurança.
// • Bloqueio automático: quando o app fica em segundo plano por alguns
//   minutos (rádio no bolso, outra tela), volta pedido o PIN.
// • Privacidade (LGPD): nomes de operadores podem ser mascarados nas
//   exportações; nenhum dado sai do aparelho.
// • Backup protegido: exportação criptografada (PBKDF2 + AES-GCM 256) — a
//   senha NÃO é armazenada em lugar nenhum; sem ela o arquivo é ilegível.
// ---------------------------------------------------------------------------

import { create } from "zustand";

// ---------------------------------------------------------------------------
// Estado de bloqueio (sessão) — todo carregamento começa bloqueado.
// ---------------------------------------------------------------------------

interface LockState {
  locked: boolean;
  lockNow: () => void;
  unlock: () => void;
}

export const useLockStore = create<LockState>()((set) => ({
  // Demo pública estática (GitHub Pages) abre sem PIN; produção segue bloqueada.
  locked: process.env.NEXT_PUBLIC_DEMO_EXPORT !== "1",
  lockNow: () => { if (process.env.NEXT_PUBLIC_DEMO_EXPORT !== "1") set({ locked: true }); },
  unlock: () => set({ locked: false }),
}));

// ---------------------------------------------------------------------------
// PIN — armazenado apenas como hash SHA-256 (prefixo de domínio + PIN).
// O hash abaixo corresponde ao PIN de fábrica escolhido pela ALDAK.
// ---------------------------------------------------------------------------

const PIN_SALT_PREFIX = "aldak-fieldtest-pin::";
const PIN_KEY = "aldak-tetra-pin-v1";

/** Hash do PIN de fábrica — o número em si não consta no código. */
const FACTORY_PIN_HASH = "0988073f2f378553d6c053fc00ca4d945c5f4a36465f4dfa4cc9fb6d399b3700";

interface PinRecord {
  h: string;
  custom: boolean;
  updatedAt: string;
}

function loadPinRecord(): PinRecord {
  if (typeof window === "undefined") {
    return { h: FACTORY_PIN_HASH, custom: false, updatedAt: "" };
  }
  try {
    const raw = localStorage.getItem(PIN_KEY);
    if (raw) {
      const p = JSON.parse(raw) as PinRecord;
      if (p && typeof p.h === "string" && p.h.length === 64) return p;
    }
  } catch {
    // registro corrompido → volta ao PIN de fábrica
  }
  return { h: FACTORY_PIN_HASH, custom: false, updatedAt: "" };
}

export function pinIsCustom(): boolean {
  return loadPinRecord().custom;
}

/** SHA-256 do PIN com prefixo de domínio (evita rainbow tables triviais). */
export async function hashPin(pin: string): Promise<string> {
  const buf = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(PIN_SALT_PREFIX + pin)
  );
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/** Formato aceito: 4 a 8 dígitos numéricos. */
export function isValidPinFormat(pin: string): boolean {
  return /^\d{4,8}$/.test(pin);
}

export async function verifyPin(pin: string): Promise<boolean> {
  if (!isValidPinFormat(pin)) return false;
  return (await hashPin(pin)) === loadPinRecord().h;
}

/** Define um novo PIN (4–8 dígitos). Só o hash é persistido. */
export async function setPin(pin: string): Promise<void> {
  const rec: PinRecord = {
    h: await hashPin(pin),
    custom: true,
    updatedAt: new Date().toISOString(),
  };
  localStorage.setItem(PIN_KEY, JSON.stringify(rec));
}

/** Volta ao PIN de fábrica (requer o PIN atual verificado pelo chamador). */
export function resetPinToFactory(): void {
  if (typeof window !== "undefined") localStorage.removeItem(PIN_KEY);
}

// ---------------------------------------------------------------------------
// Bloqueio automático em segundo plano.
// ---------------------------------------------------------------------------

export interface AutoLockConfig {
  enabled: boolean;
  minutes: number;
}

const AUTOLOCK_KEY = "aldak-tetra-autolock-v1";

export function getAutoLock(): AutoLockConfig {
  if (typeof window === "undefined") return { enabled: true, minutes: 5 };
  try {
    const raw = localStorage.getItem(AUTOLOCK_KEY);
    if (raw) {
      const p = JSON.parse(raw) as AutoLockConfig;
      // Number.isFinite + faixa: `Infinity` passava no `typeof === "number"` e
      // desligava o bloqueio automático silenciosamente (hiddenFor >= Infinity
      // nunca é verdade).
      if (
        typeof p.enabled === "boolean" &&
        typeof p.minutes === "number" &&
        Number.isFinite(p.minutes) &&
        p.minutes >= 1 &&
        p.minutes <= 60
      ) {
        return p;
      }
    }
  } catch {
    // configuração corrompida → padrão
  }
  return { enabled: true, minutes: 5 };
}

export function setAutoLock(cfg: AutoLockConfig): void {
  if (typeof window !== "undefined") localStorage.setItem(AUTOLOCK_KEY, JSON.stringify(cfg));
}

// ---------------------------------------------------------------------------
// Privacidade (LGPD) — mascaramento de nomes de operadores.
// Mantém o primeiro nome e a inicial do último (ex.: "João S."), suficiente
// para a equipe se reconhecer sem expor o nome completo em arquivos
// compartilhados. Um só nome é mantido como está.
// ---------------------------------------------------------------------------

export function maskOperator(name: string): string {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "—";
  const first = parts[0] as string;
  if (parts.length === 1) return first;
  const lastInitial = (parts[parts.length - 1] as string).charAt(0).toUpperCase();
  return `${first} ${lastInitial}.`;
}

// ---------------------------------------------------------------------------
// Backup criptografado — PBKDF2-SHA256 (150.000 iterações) → AES-GCM-256.
// A senha nunca é persistida; sem ela o conteúdo é impossível de ler.
// ---------------------------------------------------------------------------

const PBKDF2_ITERATIONS = 150_000;

export interface EncryptedEnvelope {
  app: "aldak-fieldtest";
  kind: "encrypted-backup";
  v: 1;
  alg: string;
  iterations: number;
  salt: string; // base64
  iv: string; // base64
  data: string; // base64 — conteúdo cifrado
}

export function isEncryptedEnvelope(obj: unknown): obj is EncryptedEnvelope {
  if (typeof obj !== "object" || obj === null) return false;
  const e = obj as Partial<EncryptedEnvelope>;
  if (e.app !== "aldak-fieldtest" || e.kind !== "encrypted-backup") return false;
  if (typeof e.data !== "string" || !e.data) return false;
  // O tamanho do IV e do salt é fixo pelo AES-GCM (12) e pelo PBKDF2 (16).
  // Validar aqui evita que um arquivo adulterado derrube a decifragem com um
  // erro genérico de "senha incorreta".
  if (typeof e.iv !== "string" || typeof e.salt !== "string") return false;
  try {
    if (fromB64(e.iv).length !== 12) return false;
    if (fromB64(e.salt).length !== 16) return false;
  } catch {
    return false;
  }
  return true;
}

function toB64(buf: ArrayBuffer | Uint8Array): string {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let s = "";
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i] as number);
  return btoa(s);
}

function fromB64(b64: string): Uint8Array {
  const s = atob(b64);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

async function deriveAesKey(password: string, salt: Uint8Array, iterations = PBKDF2_ITERATIONS): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveKey"]
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt: salt as unknown as BufferSource, iterations, hash: "SHA-256" },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

/** Cifra um texto (JSON do backup) com a senha escolhida. */
export async function encryptText(plain: string, password: string): Promise<EncryptedEnvelope> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveAesKey(password, salt);
  const cipher = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv: iv as unknown as BufferSource },
    key,
    new TextEncoder().encode(plain)
  );
  return {
    app: "aldak-fieldtest",
    kind: "encrypted-backup",
    v: 1,
    alg: "PBKDF2-SHA256 150000 / AES-GCM-256",
    iterations: PBKDF2_ITERATIONS,
    salt: toB64(salt),
    iv: toB64(iv),
    data: toB64(cipher),
  };
}

/** Abre um envelope criptografado. Senha errada → erro (lança exceção). */
export async function decryptText(envelope: EncryptedEnvelope, password: string): Promise<string> {
  const salt = fromB64(envelope.salt);
  const iv = fromB64(envelope.iv);
  // Usa as iterações gravadas no envelope (limitadas a uma faixa plausível),
  // senão um backup antigo deixaria de decifrar assim que a constante do
  // código mudasse — e a falha apareceria como "senha incorreta".
  const iters =
    typeof envelope.iterations === "number" &&
    Number.isFinite(envelope.iterations) &&
    envelope.iterations >= 100_000 &&
    envelope.iterations <= 1_000_000
      ? envelope.iterations
      : PBKDF2_ITERATIONS;
  const key = await deriveAesKey(password, salt, iters);
  const plain = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: iv as unknown as BufferSource },
    key,
    fromB64(envelope.data) as unknown as BufferSource
  );
  return new TextDecoder().decode(plain);
}

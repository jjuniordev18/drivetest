"use client";

// Tela de bloqueio por PIN — Layout simples e funcional
// Sem logotipo, fundo grafite com glass effect nos botões

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Delete, LockKeyhole } from "lucide-react";
import { verifyPin, useLockStore } from "@/lib/security";

const MAX_ATTEMPTS = 5;
const COOLDOWN_MS = 30_000;
const MAX_PIN = 8;
const MIN_PIN = 4;

/** Chave de estado da proteção contra força bruta. Persistida de propósito:
 *  sem ela, um F5 (ou reabrir o PWA) zerava o cooldown e o limite de
 *  tentativas — a proteção virava apenas decorativa. */
const GUARD_KEY = "aldak-tetra-lock-guard-v1";

interface GuardState {
  fails: number;
  cooldownUntil: number;
}

function readGuard(): GuardState {
  if (typeof window === "undefined") return { fails: 0, cooldownUntil: 0 };
  try {
    const raw = localStorage.getItem(GUARD_KEY);
    if (raw) {
      const p = JSON.parse(raw) as GuardState;
      if (typeof p?.fails === "number" && Number.isFinite(p.fails)) {
        const until = typeof p.cooldownUntil === "number" && Number.isFinite(p.cooldownUntil) ? p.cooldownUntil : 0;
        return { fails: Math.max(0, Math.min(MAX_ATTEMPTS, p.fails)), cooldownUntil: until };
      }
    }
  } catch {
    /* registro corrompido → recomeça limpo */
  }
  return { fails: 0, cooldownUntil: 0 };
}

function writeGuard(g: GuardState) {
  try {
    localStorage.setItem(GUARD_KEY, JSON.stringify(g));
  } catch {
    /* storage indisponível → segue só em memória */
  }
}

// ---------------------------------------------------------------------------
// Store externo do estado de proteção.
//
// O estado NÃO vive em useState: ele é lido do localStorage e sobrevive ao
// recarregamento da página. `useSyncExternalStore` resolve o problema do
// hydration (durante a hidratação o React usa `getServerSnapshot`, que
// devolve o estado neutro; só depois ele passa a ler o valor persistido)
// sem precisar setState dentro de um efeito.
// ---------------------------------------------------------------------------

const DEFAULT_GUARD: GuardState = { fails: 0, cooldownUntil: 0 };
let guardSnapshot: GuardState | null = null;
const guardListeners = new Set<() => void>();

function getGuardSnapshot(): GuardState {
  if (typeof window === "undefined") return DEFAULT_GUARD;
  if (!guardSnapshot) guardSnapshot = readGuard();
  return guardSnapshot;
}

/** Valor usado durante a renderização no servidor e na hidratação. */
function getGuardServerSnapshot(): GuardState {
  return DEFAULT_GUARD;
}

function subscribeGuard(cb: () => void): () => void {
  guardListeners.add(cb);
  return () => {
    guardListeners.delete(cb);
  };
}

function setGuard(next: GuardState) {
  guardSnapshot = next;
  writeGuard(next);
  guardListeners.forEach((l) => l());
}

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"] as const;

export function AppLock() {
  const locked = useLockStore((s) => s.locked);
  const unlock = useLockStore((s) => s.unlock);
  const [pin, setPin] = useState("");
  const [error, setError] = useState(false);
  const [checking, setChecking] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const shakeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Estado de proteção lido do armazenamento do aparelho.
  const guard = useSyncExternalStore(subscribeGuard, getGuardSnapshot, getGuardServerSnapshot);

  const cdLeft = Math.max(0, guard.cooldownUntil - now);
  const inCd = cdLeft > 0;
  // A expiração do cooldown é DERIVADA do tempo, não um reset gravado no
  // storage: assim recarregar a página no meio do cooldown não devolve as
  // tentativas ao usuário, e o fim do cooldown reabre a janela sozinho.
  const cooldownExpired = guard.cooldownUntil > 0 && now >= guard.cooldownUntil;
  const activeFails = cooldownExpired ? 0 : guard.fails;
  const attemptsLeft = Math.max(0, MAX_ATTEMPTS - activeFails);

  useEffect(() => {
    if (!inCd) return;
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, [inCd]);

  useEffect(() => {
    return () => {
      if (shakeTimer.current) clearTimeout(shakeTimer.current);
    };
  }, []);

  const flashError = useCallback(() => {
    setError(true);
    if (shakeTimer.current) clearTimeout(shakeTimer.current);
    shakeTimer.current = setTimeout(() => setError(false), 600);
  }, []);

  const submit = useCallback(async () => {
    if (checking || inCd || pin.length < MIN_PIN) {
      flashError();
      return;
    }
    setChecking(true);
    const ok = await verifyPin(pin);
    if (ok) {
      setPin("");
      setGuard({ fails: 0, cooldownUntil: 0 });
      unlock();
    } else {
      const f = activeFails + 1;
      setPin("");
      if (f >= MAX_ATTEMPTS) {
        setGuard({ fails: f, cooldownUntil: Date.now() + COOLDOWN_MS });
      } else {
        // Zera o marcador de cooldown: a nova janela de tentativas começa
        // limpa (o cooldown anterior já expirou).
        setGuard({ fails: f, cooldownUntil: 0 });
      }
    }
    setChecking(false);
  }, [activeFails, checking, flashError, inCd, pin.length, pin, unlock]);

  const press = (k: string) => {
    if (checking || inCd || pin.length >= MAX_PIN) return;
    setError(false);
    setPin((p) => p + k);
  };

  const back = () => {
    if (checking || inCd) return;
    setError(false);
    setPin((p) => p.slice(0, -1));
  };

  if (!locked) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center overflow-y-auto">
      {/* Imagem de fundo institucional (mesma arte nítida do app) */}
      <div
        className="absolute inset-0 bg-cover bg-center bg-no-repeat"
        style={{ backgroundImage: "url(/brand/aldak-fundo-escuro.jpg)" }}
        aria-hidden="true"
      />
      {/* Véu grafite para o conteúdo (teclado e pontos) ficar legível */}
      <div className="absolute inset-0 bg-slate-900/40" />

      {/* Conteúdo centralizado */}
      <div className="relative z-10 w-full max-w-md flex flex-col items-center px-4">
        {/* Informações de tentativas */}
        {!inCd && (
          <p className="text-sm text-slate-300/80 mb-4" aria-live="polite">
            Tentativas restantes: <span className="font-medium text-cyan-400">{attemptsLeft}</span>
          </p>
        )}

        {/* Pontos PIN — MAX_PIN indicadores (o PIN aceita de 4 a 8 dígitos;
            com só 4 pontos o operador não sabia quantos dígitos já digitou
            e podia completar o PIN errado, travando-se do próprio app). */}
        <div className="flex flex-wrap justify-center gap-[16px] mb-6" role="group" aria-label="Indicadores de PIN digitado">
          {Array.from({ length: MAX_PIN }).map((_, i) => (
            <div
              key={i}
              className={`w-5 h-5 rounded-full border-2 transition-all duration-300 ${
                i < pin.length ? "bg-cyan-400 border-cyan-300 scale-105" : "border-slate-400/50 bg-slate-500/30"
              }`}
              aria-hidden="true"
            />
          ))}
        </div>
        <p className="sr-only" aria-live="polite">
          {pin.length} de {MIN_PIN} dígitos mínimos digitados
        </p>

        {/* Teclado centralizado com 1cm entre números */}
        <div className="flex flex-col gap-[16px] justify-center items-center w-full">
          {/* Linha 1: 1 2 3 */}
          <div className="flex gap-[16px]" role="group" aria-label="Teclado linha 1">
            {[...KEYS.slice(0, 3)].map((k) => (
              <button
                key={k}
                onClick={() => press(k)}
                disabled={checking || inCd}
                className="h-16 w-16 text-2xl font-medium text-white bg-white/10 dark:bg-white/15 backdrop-blur-sm hover:bg-white/20 dark:hover:bg-white/25 rounded-xl border border-white/20 dark:border-white/30 shadow-[0_8px_32px_rgba(0,0,0,0.3)] transition-all duration-200 focus:ring-2 focus:ring-cyan-400 focus:outline-none"
                aria-label={`Número ${k}`}
              >
                {k}
              </button>
            ))}
          </div>
          
          {/* Linha 2: 4 5 6 */}
          <div className="flex gap-[16px]" role="group" aria-label="Teclado linha 2">
            {[...KEYS.slice(3, 6)].map((k) => (
              <button
                key={k}
                onClick={() => press(k)}
                disabled={checking || inCd}
                className="h-16 w-16 text-2xl font-medium text-white bg-white/10 dark:bg-white/15 backdrop-blur-sm hover:bg-white/20 dark:hover:bg-white/25 rounded-xl border border-white/20 dark:border-white/30 shadow-[0_8px_32px_rgba(0,0,0,0.3)] transition-all duration-200 focus:ring-2 focus:ring-cyan-400 focus:outline-none"
                aria-label={`Número ${k}`}
              >
                {k}
              </button>
            ))}
          </div>
          
          {/* Linha 3: 7 8 9 */}
          <div className="flex gap-[16px]" role="group" aria-label="Teclado linha 3">
            {[...KEYS.slice(6, 9)].map((k) => (
              <button
                key={k}
                onClick={() => press(k)}
                disabled={checking || inCd}
                className="h-16 w-16 text-2xl font-medium text-white bg-white/10 dark:bg-white/15 backdrop-blur-sm hover:bg-white/20 dark:hover:bg-white/25 rounded-xl border border-white/20 dark:border-white/30 shadow-[0_8px_32px_rgba(0,0,0,0.3)] transition-all duration-200 focus:ring-2 focus:ring-cyan-400 focus:outline-none"
                aria-label={`Número ${k}`}
              >
                {k}
              </button>
            ))}
          </div>
          
          {/* Linha 4: Backspace OK 0 */}
          <div className="flex gap-[16px]" role="group" aria-label="Teclado controle">
            <button
              onClick={back}
              disabled={checking || inCd}
              className="h-16 w-16 text-white bg-white/10 dark:bg-white/15 backdrop-blur-sm hover:bg-white/20 dark:hover:bg-white/25 rounded-xl border border-white/20 dark:border-white/30 shadow-[0_8px_32px_rgba(0,0,0,0.3)] flex items-center justify-center transition-all duration-200 focus:ring-2 focus:ring-cyan-400 focus:outline-none"
              aria-label="Apagar último dígito"
            >
              <Delete className="w-6 h-6" aria-hidden="true" />
            </button>
            <button
              id="ok"
              onClick={submit}
              disabled={checking || inCd || pin.length < MIN_PIN}
              className="h-16 w-16 text-xl font-medium text-white bg-cyan-500/80 hover:bg-cyan-400/90 rounded-xl border border-white/30 shadow-[0_8px_32px_rgba(0,0,0,0.3)] transition-all duration-200 focus:ring-2 focus:ring-cyan-300 focus:outline-none"
              aria-label="Confirmar PIN"
            >
              {checking ? (
                <span className="animate-spin">✓</span>
              ) : (
                "OK"
              )}
            </button>
            <button
              onClick={() => press("0")}
              disabled={checking || inCd}
              className="h-16 w-16 text-2xl font-medium text-white bg-white/10 dark:bg-white/15 backdrop-blur-sm hover:bg-white/20 dark:hover:bg-white/25 rounded-xl border border-white/20 dark:border-white/30 shadow-[0_8px_32px_rgba(0,0,0,0.3)] transition-all duration-200 focus:ring-2 focus:ring-cyan-400 focus:outline-none"
              aria-label="Número 0"
            >
              0
            </button>
          </div>
        </div>

        {inCd && (
          <p className="mt-6 text-amber-300/80 flex items-center gap-2" role="status">
            <LockKeyhole className="w-4 h-4" aria-hidden="true" />
            <span>Bloqueado por {Math.ceil(cdLeft / 1000)}s</span>
          </p>
        )}
      </div>
    </div>
  );
}
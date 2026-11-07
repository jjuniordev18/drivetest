"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Download, Share, Smartphone, X } from "lucide-react";

// ---------------------------------------------------------------------------
// Suporte a PWA: registro do Service Worker, instalação (Android/Desktop) e
// instruções para iOS. Funciona offline após a primeira abertura.
// ---------------------------------------------------------------------------

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

/** Detecta se o app está em modo instalado (standalone). */
export function useStandalone() {
  const [standalone, setStandalone] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(display-mode: standalone)");
    const upd = () =>
      setStandalone(
        mq.matches ||
          (window.navigator as Navigator & { standalone?: boolean }).standalone === true
      );
    upd();
    mq.addEventListener?.("change", upd);
    return () => mq.removeEventListener?.("change", upd);
  }, []);
  return standalone;
}

/** Capacidade de instalação via beforeinstallprompt (Chrome/Edge — Android e Desktop). */
export function useInstallCapability() {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);
  const promptInstall = useCallback(async () => {
    if (!deferred) return false;
    await deferred.prompt();
    setDeferred(null);
    return true;
  }, [deferred]);
  return { canInstall: !!deferred, promptInstall };
}

/** Registro do Service Worker.
 *
 *  O SW NÃO é registrado em desenvolvimento: em dev os chunks do Next têm
 *  nome estável e o cache (stale-while-revalidate) continuaria servindo o
 *  JavaScript antigo depois de cada alteração — o HMR pareceria funcionar,
 *  mas a tela executaria o código anterior. Em produção os arquivos têm hash
 *  no nome, então o cache é seguro.
 */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    if (process.env.NODE_ENV !== "production") {
      // Limpa registrations e caches deixados por execuções anteriores em dev.
      navigator.serviceWorker.getRegistrations().then((rs) => rs.forEach((r) => r.unregister()));
      if ("caches" in window) {
        caches.keys().then((ks) => ks.forEach((k) => caches.delete(k)));
      }
      return;
    }
    const register = () => {
      navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    };
    if (document.readyState === "complete") {
      register();
    } else {
      window.addEventListener("load", register);
      return () => window.removeEventListener("load", register);
    }
  }, []);
  return null;
}

/**
 * Banner flutuante de instalação:
 * - Android/Desktop: usa beforeinstallprompt (instalação nativa).
 * - iOS: mostra as instruções (Compartilhar → Adicionar à Tela de Início).
 * - Não aparece se já instalado ou se o usuário dispensou.
 */
export function InstallPrompt() {
  const standalone = useStandalone();
  const { canInstall, promptInstall } = useInstallCapability();
  const [dismissed, setDismissed] = useState(
    () =>
      typeof window !== "undefined" &&
      localStorage.getItem("aldak-install-dismissed") === "1"
  );
  const [isIOS] = useState(() => {
    if (typeof window === "undefined") return false;
    const ua = window.navigator.userAgent;
    return (
      /iphone|ipad|ipod/i.test(ua) || (/Macintosh/i.test(ua) && "ontouchend" in document)
    );
  });
  // Visibilidade assíncrona (iOS: após 2s; ou quando Configurações solicitar)
  const [forcedVisible, setForcedVisible] = useState(false);

  useEffect(() => {
    if (!isIOS) return;
    const t = setTimeout(() => setForcedVisible(true), 2000);
    return () => clearTimeout(t);
  }, [isIOS]);

  // Permite que a aba Configurações dispare o diálogo/banner de instalação
  useEffect(() => {
    const onRequest = () => {
      if (canInstall) {
        promptInstall();
      } else {
        setForcedVisible(true);
      }
    };
    window.addEventListener("aldak-request-install", onRequest);
    return () => window.removeEventListener("aldak-request-install", onRequest);
  }, [canInstall, promptInstall]);

  const dismiss = () => {
    localStorage.setItem("aldak-install-dismissed", "1");
    setDismissed(true);
  };

  const show = !standalone && !dismissed && (canInstall || forcedVisible);
  if (!show) return null;

  return (
    <div
      className="fixed bottom-20 left-3 right-3 z-50 sm:bottom-6 sm:left-auto sm:right-6 sm:w-96 print:hidden"
      role="dialog"
      aria-label="Instalar aplicativo"
    >
      <div className="rounded-xl border bg-background p-4 shadow-lg">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-aldak-navy text-white">
            <Smartphone className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">Instalar o ALDAK Tecnologia</p>
            {isIOS ? (
              <p className="mt-1 text-xs text-muted-foreground">
                No iPhone/iPad: toque em <Share className="inline h-3.5 w-3.5" aria-label="Compartilhar" />{" "}
                <strong>Compartilhar</strong> e depois em <strong>“Adicionar à Tela de Início”</strong>.
              </p>
            ) : (
              <p className="mt-1 text-xs text-muted-foreground">
                Instale no celular ou notebook para abrir como aplicativo e usar sem internet.
              </p>
            )}
            <div className="mt-3 flex gap-2">
              {!isIOS && (
                <Button size="sm" className="h-9" onClick={() => promptInstall()} disabled={!canInstall}>
                  <Download className="mr-1.5 h-4 w-4" />
                  {canInstall ? "Instalar agora" : "Aguarde…"}
                </Button>
              )}
              <Button size="sm" variant="ghost" className="h-9" onClick={dismiss}>
                Agora não
              </Button>
            </div>
          </div>
          <button
            onClick={dismiss}
            className="rounded p-1 text-muted-foreground hover:bg-muted"
            aria-label="Dispensar aviso de instalação"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

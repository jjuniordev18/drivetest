"use client";

import { useEffect, useState } from "react";
import {
  BookOpen,
  BookOpenCheck,
  LayoutDashboard,
  LockKeyhole,
  Map,
  RadioTower,
  ClipboardList,
  FileBarChart,
  Settings2,
} from "lucide-react";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/app/theme-toggle";
import { AppLock } from "@/components/app/app-lock";
import { getAutoLock, useLockStore } from "@/lib/security";
import { useThemeSync } from "@/lib/theme";
import { Dashboard } from "@/components/app/dashboard";
import { TestForm } from "@/components/app/test-form";
import { WalkTest } from "@/components/app/walk-test";
import { CoverageMap } from "@/components/app/coverage-map";
import { HistoryTable } from "@/components/app/history-table";
import { Reports } from "@/components/app/reports";
import { Settings } from "@/components/app/settings";
import { Manual } from "@/components/app/manual";
import { FieldSheet } from "@/components/app/field-sheet";
import { useAppStore } from "@/lib/store";
import { cn } from "@/lib/utils";

type Tab = "painel" | "novo" | "mapa" | "historico" | "relatorio" | "config" | "manual";

const NAV: { id: Tab; label: string; short: string; icon: typeof LayoutDashboard }[] = [
  { id: "painel", label: "Painel", short: "Painel", icon: LayoutDashboard },
  { id: "novo", label: "Novo Teste", short: "Coletar", icon: RadioTower },
  { id: "mapa", label: "Mapa de Cobertura", short: "Mapa", icon: Map },
  { id: "historico", label: "Histórico", short: "Histórico", icon: ClipboardList },
  { id: "relatorio", label: "Relatório", short: "Relatório", icon: FileBarChart },
  { id: "config", label: "Configurações", short: "Config", icon: Settings2 },
  { id: "manual", label: "Manual", short: "Manual", icon: BookOpen },
];

export default function Home() {
  const [tab, setTab] = useState<Tab>("painel");
  const [collectMode, setCollectMode] = useState<"individual" | "continua">("individual");
  const [sheetOpen, setSheetOpen] = useState(false);
  const tests = useAppStore((s) => s.tests);
  const meta = useAppStore((s) => s.meta);
  const [online, setOnline] = useState(true);
  useThemeSync();
  const lockNow = useLockStore((s) => s.lockNow);
  const locked = useLockStore((s) => s.locked);

  useEffect(() => {
    const upd = () => setOnline(navigator.onLine);
    upd();
    window.addEventListener("online", upd);
    window.addEventListener("offline", upd);
    return () => {
      window.removeEventListener("online", upd);
      window.removeEventListener("offline", upd);
    };
  }, []);

  // Bloqueio automático: se o app ficar em segundo plano (outro app, tela
  // desligada) por mais que o tempo configurado, volta a pedir o PIN.
  useEffect(() => {
    let hiddenAt = 0;
    const onVisibility = () => {
      if (document.hidden) {
        hiddenAt = Date.now();
        return;
      }
      const hiddenFor = hiddenAt ? Date.now() - hiddenAt : 0;
      hiddenAt = 0;
      const cfg = getAutoLock();
      if (cfg.enabled && hiddenFor >= cfg.minutes * 60_000) lockNow();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [lockNow]);

  // Contagem de críticos considera apenas testes reais (simulações ficam de fora).
  const criticalCount = tests.filter((t) => t.result === "CRITICO" && !t.simulated).length;

  return (
    <div className="flex min-h-screen flex-col bg-muted/30">
      {/* Fundo institucional ALDAK — marca d'água nítida e visível nos dois
          temas. A arte (navy sobre papel branco) é exibida inteira via
          object-contain; no tema claro o traço navy aparece sobre o fundo
          branco, e no tema escuro a imagem é invertida + mesclada em "screen"
          para virar traço claro sobre o grafite, sem criar um retângulo preto. */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-background print:hidden"
      >
        <img
          src="/brand/aldak-fundo.jpg"
          alt=""
          className="h-full w-full object-contain object-center opacity-[0.6] dark:opacity-[0.35] dark:invert dark:mix-blend-screen"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-background/70 via-background/10 to-background/70" />
      </div>
      {/* Enquanto o app está travado, o conteúdo NÃO é renderizado.
          Antes ele ficava montado atrás do overlay do PIN — visível no
          DevTools, em leitores de tela e na IMPRESSÃO (Ctrl+P / salvar PDF).
          O PIN passa a proteger a tela E os dados em repouso no DOM. */}
      {!locked && (
        <>
      {/* Cabeçalho */}
      <header className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80 print:hidden">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex min-w-0 items-center gap-3">
            {/* Nome do app = logotipo oficial da ALDAK, exatamente como enviado */}
            <img
              src="/brand/aldak-logo.png"
              alt="ALDAK Tecnologia"
              className="h-11 w-auto shrink-0 rounded-md"
            />
            <h1 className="sr-only">ALDAK Tecnologia — Drive Test TETRA (rede DAMM)</h1>
            <p className="min-w-0 truncate border-l pl-3 text-xs text-muted-foreground">
              Drive test TETRA (rede DAMM) · Comunicação para missão crítica · {meta.companyName}
            </p>
          </div>
          <div className="hidden items-center gap-2 sm:flex">
            <span
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium",
                online
                  ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-900"
                  : "bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-900"
              )}
              title={online ? "Conectado à internet" : "Sem internet — a coleta continua funcionando e salva no aparelho"}
            >
              <span
                className={cn(
                  "h-2 w-2 rounded-full",
                  online ? "bg-emerald-500" : "bg-amber-500"
                )}
              />
              {online ? "Online" : "Offline"} · {tests.length} testes salvos
            </span>
            {criticalCount > 0 && (
              <span className="rounded-full border bg-red-50 px-3 py-1 text-xs font-medium text-red-700 dark:bg-red-950/60 dark:text-red-300 dark:border-red-900">
                {criticalCount} críticos
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="icon"
              className="h-10 w-10 shrink-0"
              onClick={lockNow}
              aria-label="Bloquear o aplicativo (pede o PIN)"
              title="Bloquear o aplicativo — volta a pedir o PIN"
            >
              <LockKeyhole className="h-5 w-5" aria-hidden="true" />
            </Button>
            <ThemeToggle />
          </div>
        </div>

        {/* Navegação desktop */}
        <nav className="mx-auto hidden max-w-6xl gap-1 px-4 pb-2 sm:flex" aria-label="Seções">
          {NAV.map((n) => (
            <button
              key={n.id}
              onClick={() => setTab(n.id)}
              className={cn(
                "flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                tab === n.id
                  ? "bg-aldak-blue text-white dark:bg-aldak-deep dark:text-white dark:ring-1 dark:ring-border"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              )}
              aria-current={tab === n.id ? "page" : undefined}
            >
              <n.icon className="h-4 w-4" aria-hidden="true" />
              {n.label}
            </button>
          ))}
        </nav>
      </header>

      {/* Conteúdo */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-28 pt-4 sm:px-4 sm:pb-8">
        <div className="mb-4 flex items-center justify-between gap-2 sm:hidden">
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium",
              online
                ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-900"
                : "bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-900"
            )}
          >
            <span
              className={cn(
                "h-2 w-2 rounded-full",
                online ? "bg-emerald-500" : "bg-amber-500"
              )}
            />
            {online ? "Online" : "Offline"} · {tests.length} testes salvos neste aparelho
          </span>
        </div>
        {tab === "painel" && <Dashboard />}
        {/* A aba "Novo Teste" fica MONTADA mesmo quando não é a aba visível.
            Antes ela era desmontada ao trocar de aba e a coleta contínua
            (WalkTest) perdia TODOS os pontos capturados — o operador
            conferia o mapa e voltava para uma lista vazia. */}
        <div className={tab === "novo" ? "space-y-4" : "hidden"}>
            {/* Folha de campo — passo a passo impresso */}
            <div className="flex flex-col gap-2 rounded-xl border bg-accent/60 p-3 sm:flex-row sm:items-center sm:justify-between print:hidden">
              <div className="flex items-start gap-2.5">
                <BookOpenCheck className="mt-0.5 h-5 w-5 shrink-0 text-aldak-blue" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold">Folha de Campo — passo a passo da coleta</p>
                  <p className="text-xs text-muted-foreground">
                    Checklist do dia, ordem dos passos em cada ponto, escala de cores do sinal e
                    registro em papel de reserva. Imprima e leve para o campo.
                  </p>
                </div>
              </div>
              <Button className="h-10 shrink-0" onClick={() => setSheetOpen(true)}>
                <BookOpenCheck className="mr-2 h-4 w-4" />
                Abrir folha de campo
              </Button>
            </div>
            <Tabs value={collectMode} onValueChange={(v) => setCollectMode(v as "individual" | "continua")}>
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="individual">Individual (ponto)</TabsTrigger>
                <TabsTrigger value="continua">Contínua (GPS)</TabsTrigger>
              </TabsList>
            </Tabs>
            {collectMode === "individual" ? (
              <TestForm onSaved={() => setTab("historico")} />
            ) : (
              <WalkTest onSaved={() => setTab("mapa")} />
            )}
        </div>
        {tab === "mapa" && <CoverageMap />}
        {tab === "historico" && <HistoryTable />}
        {tab === "relatorio" && <Reports />}
        {tab === "config" && <Settings />}
        {tab === "manual" && <Manual onOpenTab={(t) => setTab(t)} />}
      </main>

      {/* Rodapé */}
      <footer className="mt-auto border-t bg-background py-4 print:hidden">
        <div className="mx-auto max-w-6xl px-4 text-center text-xs text-muted-foreground sm:pb-0">
          {meta.companyName} — Nossas soluções protegem vidas. Comunicação para missão crítica ·
          Dados armazenados localmente no dispositivo (funciona sem internet)
        </div>
      </footer>

      {/* Folha de campo (overlay imprimível) */}
      <FieldSheet open={sheetOpen} onClose={() => setSheetOpen(false)} />
        </>
      )}

      {/* Bloqueio por PIN — cobre todo o app enquanto travado */}
      <AppLock />

      {!locked && (
        <>
      {/* Navegação mobile (barra inferior) */}
      <nav
        className="fixed inset-x-0 bottom-0 z-40 border-t bg-background pb-[env(safe-area-inset-bottom)] sm:hidden print:hidden"
        aria-label="Navegação principal"
      >
        <div className="grid grid-cols-7">
          {NAV.map((n) => (
            <button
              key={n.id}
              onClick={() => setTab(n.id)}
              className={cn(
                "flex min-h-[56px] flex-col items-center justify-center gap-0.5 px-0.5 text-[10px] font-medium transition-colors",
                tab === n.id ? "text-aldak-blue" : "text-muted-foreground"
              )}
              aria-current={tab === n.id ? "page" : undefined}
            >
              <n.icon className="h-5 w-5" aria-hidden="true" />
              <span className="w-full truncate text-center">{n.short}</span>
            </button>
          ))}
        </div>
      </nav>
        </>
      )}
    </div>
  );
}

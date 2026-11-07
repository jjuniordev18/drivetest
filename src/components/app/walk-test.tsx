"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label, LabelText } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/hooks/use-toast";
import {
  Navigation,
  Play,
  Save,
  Square,
  Trash2,
} from "lucide-react";
import { useAppStore } from "@/lib/store";
import { evaluateRssi, evaluateTest, QUALITY_LABEL, RESULT_LABEL } from "@/lib/evaluation";
import { QualityBadge } from "./status-badges";
import { InlineAreaCreate, InlineStationCreate } from "./inline-create";
import { cn } from "@/lib/utils";

// ---------------------------------------------------------------------------
// Modo Coleta Contínua (walk/drive test) — espelha as ferramentas profissionais
// de drive test: o GPS é registrado automaticamente em intervalos regulares
// enquanto o operador acompanha o nível de sinal (RSSI) no rádio TETRA.
// Cada ponto capturado gera um teste DL georreferenciado.
// ---------------------------------------------------------------------------

interface WalkPoint {
  lat: number;
  lng: number;
  accuracy?: number;
  rssi: number;
  at: string;
}

const INTERVALS = [5, 10, 15, 30, 60];

/**
 * Rascunho da rota em andamento.
 *
 * Os pontos capturados ficavam SÓ na memória do componente. Duas situações
 * reais em campo quebravam isso:
 *   1) o auto-lock (5 min por padrão) desmonta a tela inteira enquanto o app
 *      está travado → ao desbloquear, a rota capturada sumia;
 *   2) o navegador/app fecha ou recarrega no meio do percurso.
 * O rascunho é gravado no aparelho a cada ponto e restaurado ao abrir a tela.
 */
const DRAFT_KEY = "aldak-tetra-walk-draft-v1";

interface WalkDraft {
  points: WalkPoint[];
  areaId: string;
  stationId: string;
  issi: string;
  operator: string;
  intervalSec: number;
  rssi: number;
  simulated: boolean;
}

const EMPTY_DRAFT: WalkDraft = {
  points: [],
  areaId: "",
  stationId: "",
  issi: "",
  operator: "",
  intervalSec: 10,
  rssi: -85,
  simulated: false,
};

function isWalkPoint(v: unknown): v is WalkPoint {
  if (typeof v !== "object" || v === null) return false;
  const p = v as Partial<WalkPoint>;
  return (
    typeof p.lat === "number" && Number.isFinite(p.lat) && Math.abs(p.lat) <= 90 &&
    typeof p.lng === "number" && Number.isFinite(p.lng) && Math.abs(p.lng) <= 180 &&
    typeof p.rssi === "number" && Number.isFinite(p.rssi) &&
    typeof p.at === "string" && !Number.isNaN(Date.parse(p.at))
  );
}

// ---------------------------------------------------------------------------
// Store externo do rascunho.
//
// O rascunho é o estado da sessão de coleta. Ele vive no localStorage para
// sobreviver ao auto-lock (que desmonta a tela), ao recarregamento e ao
// fechamento do app no meio do percurso.
//
// `useSyncExternalStore` é o padrão correto aqui: durante a hidratação o
// React usa `getServerSnapshot` (vazio, igual ao servidor) e só depois passa
// a ler o rascunho real — sem hydration mismatch e sem setState em efeito.
// ---------------------------------------------------------------------------

let draftSnapshot: WalkDraft | null = null;
const draftListeners = new Set<() => void>();

function getDraftSnapshot(): WalkDraft {
  if (typeof window === "undefined") return EMPTY_DRAFT;
  if (draftSnapshot) return draftSnapshot;
  let loaded: WalkDraft = { ...EMPTY_DRAFT };
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (raw) {
      const d = JSON.parse(raw) as Partial<WalkDraft>;
      if (Array.isArray(d.points)) {
        loaded = {
          points: d.points.filter(isWalkPoint),
          areaId: typeof d.areaId === "string" ? d.areaId : "",
          stationId: typeof d.stationId === "string" ? d.stationId : "",
          issi: typeof d.issi === "string" ? d.issi : "",
          operator: typeof d.operator === "string" ? d.operator : "",
          intervalSec:
            typeof d.intervalSec === "number" && d.intervalSec > 0 ? d.intervalSec : 10,
          rssi: typeof d.rssi === "number" && Number.isFinite(d.rssi) ? d.rssi : -85,
          simulated: d.simulated === true,
        };
      }
    }
  } catch {
    /* rascunho corrompido → começa limpo */
  }
  draftSnapshot = loaded;
  return draftSnapshot;
}

/** Valor usado no servidor e durante a hidratação. */
function getDraftServerSnapshot(): WalkDraft {
  return EMPTY_DRAFT;
}

function subscribeDraft(cb: () => void): () => void {
  draftListeners.add(cb);
  return () => {
    draftListeners.delete(cb);
  };
}

/** Atualiza o rascunho em memória e avisa os assinantes. */
function setDraft(next: WalkDraft | ((prev: WalkDraft) => WalkDraft)): void {
  const cur = getDraftSnapshot();
  const val = typeof next === "function" ? next(cur) : next;
  draftSnapshot = val;
  draftListeners.forEach((l) => l());
}

/** Grava/apaga o rascunho no aparelho. */
function persistDraft(d: WalkDraft) {
  try {
    // Só remove quando não há nada de sessão — assim o operador não precisa
    // redigitar área/estação/ISSI após um recarregamento.
    const vazio =
      !d.points.length &&
      !d.areaId &&
      !d.stationId &&
      !d.issi &&
      !d.operator;
    if (vazio) {
      localStorage.removeItem(DRAFT_KEY);
      return;
    }
    localStorage.setItem(DRAFT_KEY, JSON.stringify(d));
  } catch {
    /* armazenamento indisponível → segue só em memória */
  }
}

export function WalkTest({ onSaved }: { onSaved?: () => void }) {
  const stations = useAppStore((s) => s.stations);
  const areas = useAppStore((s) => s.areas);
  const thresholds = useAppStore((s) => s.thresholds);
  const addTest = useAppStore((s) => s.addTest);
  const addOperator = useAppStore((s) => s.addOperator);
  const addRadio = useAppStore((s) => s.addRadio);

  // Todo o estado de sessão vem do rascunho (persistido no aparelho).
  const draft = useSyncExternalStore(subscribeDraft, getDraftSnapshot, getDraftServerSnapshot);
  const areaId = draft.areaId;
  const stationId = draft.stationId;
  const issi = draft.issi;
  const operator = draft.operator;
  const intervalSec = draft.intervalSec;
  const rssi = draft.rssi;
  /** Teste de simulação/treino: nunca entra no painel, mapa ou relatório do cliente. */
  const simulated = draft.simulated;
  const points = draft.points;

  const patchDraft = useCallback((patch: Partial<WalkDraft>) => {
    setDraft((prev) => ({ ...prev, ...patch }));
  }, []);

  const [running, setRunning] = useState(false);
  const [lastFix, setLastFix] = useState<WalkPoint | null>(null);
  const [gpsError, setGpsError] = useState("");
  /** Indica que a rota foi recuperada do rascunho do aparelho. */
  const [restored, setRestored] = useState(false);

  const rssiRef = useRef(rssi);
  useEffect(() => {
    rssiRef.current = rssi;
  }, [rssi]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Limpa o timer se o componente for desmontado (troca de aba)
  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  // Persiste o rascunho (com atraso curto, para agrupar as digitação).
  useEffect(() => {
    const t = setTimeout(() => persistDraft(draft), 400);
    return () => clearTimeout(t);
  }, [draft]);

  // Avisa uma única vez que a rota foi recuperada do aparelho.
  const restoredRef = useRef(false);
  useEffect(() => {
    if (!points.length || restoredRef.current) return;
    restoredRef.current = true;
    setRestored(true);
    toast({
      title: "Rota em andamento recuperada",
      description: `${points.length} ponto(s) capturados antes foram restaurados. Salve para gravá-los no histórico.`,
    });
  }, [points.length]);

  const capture = () => {
    if (!("geolocation" in navigator)) {
      setGpsError("Este dispositivo não suporta geolocalização.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const p: WalkPoint = {
          lat: Math.round(pos.coords.latitude * 1e6) / 1e6,
          lng: Math.round(pos.coords.longitude * 1e6) / 1e6,
          accuracy: Math.round(pos.coords.accuracy),
          rssi: rssiRef.current,
          at: new Date().toISOString(),
        };
        setLastFix(p);
        setDraft((prev) => ({ ...prev, points: [...prev.points, p] }));
        setGpsError("");
      },
      (err) => {
        setGpsError(
          err.code === err.PERMISSION_DENIED
            ? "Permissão de localização negada — permita o acesso ao GPS."
            : "Sinal de GPS indisponível neste momento; tentando novamente…"
        );
      },
      { enableHighAccuracy: true, timeout: 9000, maximumAge: 4000 }
    );
  };

  const start = () => {
    if (!areaId || !stationId || !issi.trim()) {
      toast({
        title: "Preencha os dados obrigatórios",
        description: "Área, estação-base e ISSI do rádio são obrigatórios.",
        variant: "destructive",
      });
      return;
    }
    if (!("geolocation" in navigator)) {
      toast({
        title: "GPS indisponível",
        description: "Este dispositivo não suporta geolocalização.",
        variant: "destructive",
      });
      return;
    }
    setRunning(true);
    setGpsError("");
    capture(); // primeiro ponto imediatamente
    timerRef.current = setInterval(capture, intervalSec * 1000);
    toast({
      title: "Coleta contínua iniciada",
      description: `Um ponto GPS a cada ${intervalSec} s. Ajuste o RSSI conforme a leitura do rádio.`,
    });
  };

  const stop = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = null;
    setRunning(false);
  };

  const discard = () => {
    setDraft((prev) => ({ ...prev, points: [] }));
    setLastFix(null);
    setRestored(false);
    restoredRef.current = false;
    // Apaga o rascunho: os pontos descartados não devem voltar na próxima abertura.
    persistDraft({ ...getDraftSnapshot(), points: [] });
  };

  const saveAll = () => {
    if (!points.length) return;
    const opName = operator.trim() || "Equipe de Campo";
    if (operator.trim()) addOperator(operator.trim());
    if (issi.trim()) addRadio({ issi: issi.trim() });
    points.forEach((p) => {
      const dl = { rssiDbm: p.rssi };
      addTest({
        createdAt: p.at,
        operator: opName,
        type: "DL",
        areaId,
        stationId,
        radioIssi: issi.trim(),
        gps: { lat: p.lat, lng: p.lng, accuracy: p.accuracy },
        gpsSource: "device",
        dl,
        result: evaluateTest(dl, undefined, thresholds),
        simulated: simulated || undefined,
        notes: `Coleta contínua — ponto automático (${intervalSec}s)`,
      });
    });
    toast({
      title: `${points.length} testes salvos no dispositivo`,
      description: simulated
        ? "Treino salvo: fica no Histórico com a marca “Treino”, fora do mapa e do relatório."
        : "Pontos georreferenciados disponíveis no Mapa de Cobertura e no histórico.",
    });
    setDraft((prev) => ({ ...prev, points: [] }));
    setLastFix(null);
    setRestored(false);
    restoredRef.current = false;
    // Os pontos já foram para o histórico — o rascunho não pode ressuscitar.
    persistDraft({ ...getDraftSnapshot(), points: [] });
    onSaved?.();
  };

  const rssiQ = evaluateRssi(rssi, thresholds);
  const resultCount = {
    APROVADO: points.filter((p) => evaluateTest({ rssiDbm: p.rssi }, undefined, thresholds) === "APROVADO").length,
    ATENCAO: points.filter((p) => evaluateTest({ rssiDbm: p.rssi }, undefined, thresholds) === "ATENCAO").length,
    CRITICO: points.filter((p) => evaluateTest({ rssiDbm: p.rssi }, undefined, thresholds) === "CRITICO").length,
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Coleta contínua (walk/drive test)</CardTitle>
          <CardDescription>
            Caminhe ou dirija pela rota: o GPS é registrado automaticamente no intervalo
            escolhido. Ajuste o RSSI conforme a leitura no modo de teste do rádio TETRA.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="w-area">Área operacional *</Label>
              <div className="flex gap-2">
                <Select value={areaId} onValueChange={(v) => patchDraft({ areaId: v })} disabled={running}>
                  <SelectTrigger id="w-area" className="h-11 flex-1">
                    <SelectValue placeholder="Selecione a área" />
                  </SelectTrigger>
                  <SelectContent>
                    {areas.map((a) => (
                      <SelectItem key={a.id} value={a.id}>
                        {a.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <InlineAreaCreate onCreated={(v) => patchDraft({ areaId: v })} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="w-station">Estação-base *</Label>
              <div className="flex gap-2">
                <Select value={stationId} onValueChange={(v) => patchDraft({ stationId: v })} disabled={running}>
                  <SelectTrigger id="w-station" className="h-11 flex-1">
                    <SelectValue placeholder="Selecione a estação" />
                  </SelectTrigger>
                  <SelectContent>
                    {stations.map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.name}
                        {s.carrierMHz ? ` (${s.carrierMHz} MHz)` : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <InlineStationCreate onCreated={(v) => patchDraft({ stationId: v })} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="w-issi">ISSI do rádio *</Label>
              <Input
                id="w-issi"
                inputMode="numeric"
                placeholder="Ex.: 100234"
                value={issi}
                onChange={(e) => patchDraft({ issi: e.target.value })}
                disabled={running}
                className="h-11"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="w-operator">Operador / testador</Label>
              <Input
                id="w-operator"
                placeholder="Seu nome"
                value={operator}
                onChange={(e) => patchDraft({ operator: e.target.value })}
                className="h-11"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="w-interval">Intervalo de captura do GPS</Label>
              <Select
                value={String(intervalSec)}
                onValueChange={(v) => patchDraft({ intervalSec: parseInt(v, 10) })}
                disabled={running}
              >
                <SelectTrigger id="w-interval" className="h-11">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {INTERVALS.map((i) => (
                    <SelectItem key={i} value={String(i)}>
                      A cada {i} segundos
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                {/* O Slider do Radix é um <span role="slider">, não um campo de
                    formulário: o texto do rótulo é um <span> e o nome
                    acessível vai direto no thumb via `aria-label`. */}
                <LabelText id="w-rssi-label">RSSI atual (dBm)</LabelText>
                <QualityBadge quality={rssiQ} />
              </div>
              <div className="flex items-center gap-3">
                <Slider
                  id="w-rssi"
                  aria-label="RSSI atual (dBm)"
                  min={-110}
                  max={-40}
                  step={1}
                  value={[rssi]}
                  onValueChange={(v) => patchDraft({ rssi: v[0] })}
                  className="flex-1"
                />
                <span className="w-20 text-right font-mono text-lg font-semibold">{rssi}</span>
              </div>
              <p className="text-xs text-muted-foreground">{QUALITY_LABEL[rssiQ]} — atualize conforme desloca pelo percurso</p>
            </div>
            <div className="flex items-center justify-between gap-3 rounded-lg border border-dashed p-3 sm:col-span-2">
              <div>
                <Label htmlFor="w-sim">Teste de simulação (treino)</Label>
                <p className="text-xs text-muted-foreground">
                  Ative para ensaios: fica fora do painel, do mapa e do relatório do cliente.
                </p>
              </div>
              <Switch id="w-sim" checked={simulated} onCheckedChange={(v) => patchDraft({ simulated: v === true })} disabled={running} />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {running ? (
              <Button variant="outline" onClick={stop} className="h-12 flex-1 sm:flex-none">
                <Square className="mr-2 h-4 w-4" />
                Parar gravação
              </Button>
            ) : (
              <Button
                onClick={start}
                className="h-12 flex-1 bg-aldak-blue text-white hover:bg-aldak-deep sm:flex-none dark:bg-aldak-deep dark:hover:bg-aldak-navy dark:ring-1 dark:ring-border"
              >
                <Play className="mr-2 h-4 w-4" />
                {points.length ? "Continuar rota" : "Iniciar gravação"}
              </Button>
            )}
            {!running && points.length > 0 && (
              <>
                <Button onClick={saveAll} className="h-12 flex-1 sm:flex-none">
                  <Save className="mr-2 h-4 w-4" />
                  Salvar {points.length} testes
                </Button>
                <Button variant="ghost" onClick={discard} className="h-12">
                  <Trash2 className="mr-2 h-4 w-4" />
                  Descartar
                </Button>
              </>
            )}
          </div>

          {/* Aviso de segurança da coleta: os pontos ficam gravados no aparelho
              (sobrevive a recarregar/travar o app), mas só entram no histórico
              e no relatório quando o operador clica em "Salvar". */}
          {points.length > 0 && (
            <p className="text-xs text-muted-foreground">
              {restored
                ? "Rota recuperada do aparelho. "
                : "Os pontos ficam gravados no aparelho enquanto a coleta estiver aberta. "}
              Clique em <strong>Salvar {points.length} testes</strong> para gravá-los no histórico,
              no mapa e no relatório.
            </p>
          )}

          {/* Status ao vivo */}
          {(running || gpsError || lastFix) && (
            <div
              className={cn(
                "rounded-lg border p-4",
                gpsError ? "border-red-200 bg-red-50 dark:border-red-900 dark:bg-red-950/40" : "bg-muted/40"
              )}
            >
              <div className="flex flex-wrap items-center gap-2">
                {running && !gpsError && (
                  <span className="relative flex h-2.5 w-2.5">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-500 opacity-75" />
                    <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-red-600" />
                  </span>
                )}
                <p className="text-sm font-semibold">
                  {running ? "Gravando rota…" : "Gravação parada"}
                </p>
                <span className="rounded-full border bg-background px-2 py-0.5 text-xs font-medium">
                  {points.length} ponto{points.length === 1 ? "" : "s"} capturado
                  {points.length === 1 ? "" : "s"}
                </span>
                {lastFix && (
                  <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                    <Navigation className="h-3 w-3" />
                    Último: {lastFix.lat.toFixed(6)}, {lastFix.lng.toFixed(6)}
                    {lastFix.accuracy ? ` (±${lastFix.accuracy} m)` : ""} ·{" "}
                    {new Date(lastFix.at).toLocaleTimeString("pt-BR")}
                  </span>
                )}
              </div>
              {gpsError && (
                <p className="mt-2 text-xs font-medium text-red-700 dark:text-red-300">{gpsError}</p>
              )}
            </div>
          )}

          {/* Resumo da rota */}
          {points.length > 0 && (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-medium text-muted-foreground">Resultado estimado:</span>
                <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-medium text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300">
                  {RESULT_LABEL.APROVADO}: {resultCount.APROVADO}
                </span>
                <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 font-medium text-amber-700 dark:border-amber-900 dark:bg-amber-950/60 dark:text-amber-300">
                  {RESULT_LABEL.ATENCAO}: {resultCount.ATENCAO}
                </span>
                <span className="rounded-full border border-red-200 bg-red-50 px-2 py-0.5 font-medium text-red-700 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300">
                  {RESULT_LABEL.CRITICO}: {resultCount.CRITICO}
                </span>
              </div>
              <div className="max-h-48 overflow-y-auto rounded-lg border">
                <ul className="divide-y text-sm">
                  {points
                    .slice()
                    .reverse()
                    .map((p, idx) => {
                      const n = points.length - idx;
                      const q = evaluateRssi(p.rssi, thresholds);
                      return (
                        <li key={`${p.at}-${n}`} className="flex items-center justify-between gap-3 px-3 py-2">
                          <span className="font-mono text-xs text-muted-foreground">
                            #{String(n).padStart(3, "0")} ·{" "}
                            {new Date(p.at).toLocaleTimeString("pt-BR")} ·{" "}
                            {p.lat.toFixed(6)}, {p.lng.toFixed(6)}
                          </span>
                          <span
                            className={cn(
                              "font-mono text-sm font-semibold",
                              q === "excellent" || q === "good"
                                ? "text-emerald-600 dark:text-emerald-400"
                                : q === "fair"
                                  ? "text-amber-600 dark:text-amber-400"
                                  : "text-red-600 dark:text-red-400"
                            )}
                          >
                            {p.rssi} dBm
                          </span>
                        </li>
                      );
                    })}
                </ul>
              </div>
            </div>
          )}

          <p className="text-xs text-muted-foreground">
            Cada ponto é avaliado automaticamente pelos limiares TETRA configurados (mínimo
            operacional {thresholds.rssiMin} dBm). Ao salvar, os testes aparecem no histórico e
            georreferenciados no Mapa de Cobertura.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

"use client";

import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/hooks/use-toast";
import { Download, FileText, Printer } from "lucide-react";
import { useAppStore } from "@/lib/store";
import { maskOperator } from "@/lib/security";
import {
  coverageLabel,
  evaluateRssi,
  formatDateTime,
  RESULT_LABEL,
  TYPE_LABEL,
  UL_METHOD_LABEL,
} from "@/lib/evaluation";
import { useSignalLevels } from "./signal-legend";

/**
 * Prepara uma célula para CSV (separador `;`).
 *
 * 1) Neutraliza FÓRMULAS em TEXTO: um valor que começa com = + - @ TAB ou CR
 *    é executado pelo Excel/LibreOffice ao abrir o arquivo (CSV injection).
 *    Um nome de operador como `=HYPERLINK("http://…")` viraria executável.
 *    NÚMEROS não são tocados — RSSI é negativo por definição (-92 dBm) e
 *    prefixar com apóstrofo quebraria a leitura numérica da planilha.
 * 2) Aspas RFC 4180 quando o texto contém `;`, `"` ou quebra de linha — sem
 *    isso um `;` no nome do operador desalinha todas as colunas.
 */
function csvCell(v: unknown): string {
  if (v === null || v === undefined) return "";
  if (typeof v === "number") return Number.isFinite(v) ? String(v) : "";
  if (typeof v === "boolean") return v ? "Sim" : "Não";
  let s = String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  if (/[";\r\n]/.test(s)) s = `"${s.replace(/"/g, '""')}"`;
  return s;
}
import { cn, downloadBlob } from "@/lib/utils";

export function Reports() {
  const tests = useAppStore((s) => s.tests);
  const stations = useAppStore((s) => s.stations);
  const areas = useAppStore((s) => s.areas);
  const thresholds = useAppStore((s) => s.thresholds);
  const meta = useAppStore((s) => s.meta);
  const setMeta = useAppStore((s) => s.setMeta);
  const privacy = useAppStore((s) => s.privacy);
  const setPrivacy = useAppStore((s) => s.setPrivacy);
  const maskOps = privacy.maskOperators;
  const signalLevels = useSignalLevels();

  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [fArea, setFArea] = useState("all");
  const [fStation, setFStation] = useState("all");
  /** Simulações/treino ficam fora do relatório do cliente por padrão. */
  const [includeSim, setIncludeSim] = useState(false);

  const areaName = (id: string) => areas.find((a) => a.id === id)?.name ?? "—";
  const stationName = (id: string) => stations.find((s) => s.id === id)?.name ?? "—";

  /** Quantidade de simulações/treino no banco — contada ANTES do filtro,
   *  senão a frase "N medições de simulação não fazem parte deste relatório"
   *  exibia sempre 0 e a rastreabilidade do relatório mentia. */
  const simCount = useMemo(() => tests.filter((t) => t.simulated).length, [tests]);

  const filtered = useMemo(() => {
    return tests
      .filter((t) => (includeSim ? true : !t.simulated))
      .filter((t) => {
        if (!from && !to) return true;
        const d = new Date(t.createdAt).getTime();
        if (from && d < new Date(from + "T00:00:00").getTime()) return false;
        if (to && d > new Date(to + "T23:59:59").getTime()) return false;
        return true;
      })
      .filter((t) => (fArea === "all" ? true : t.areaId === fArea))
      .filter((t) => (fStation === "all" ? true : t.stationId === fStation))
      .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
  }, [tests, from, to, fArea, fStation, includeSim]);

  const summary = useMemo(() => {
    const total = filtered.length;
    const approved = filtered.filter((t) => t.result === "APROVADO").length;
    const attention = filtered.filter((t) => t.result === "ATENCAO").length;
    const critical = filtered.filter((t) => t.result === "CRITICO").length;
    const withDl = filtered.filter((t) => typeof t.dl?.rssiDbm === "number");
    const avgRssi = withDl.length
      ? withDl.reduce((acc, t) => acc + (t.dl?.rssiDbm ?? 0), 0) / withDl.length
      : null;
    const covered = withDl.filter((t) => (t.dl?.rssiDbm ?? -999) >= thresholds.rssiMin).length;
    const coveragePct = withDl.length ? (covered / withDl.length) * 100 : null;
    const funcPct = total ? (approved / total) * 100 : null;
    const withBer = filtered.filter((t) => typeof t.dl?.berPercent === "number");
    const avgBer = withBer.length
      ? withBer.reduce((acc, t) => acc + (t.dl?.berPercent ?? 0), 0) / withBer.length
      : null;

    const byArea = areas
      .map((a) => {
        const list = filtered.filter((t) => t.areaId === a.id);
        const dlList = list.filter((t) => typeof t.dl?.rssiDbm === "number");
        const avg =
          dlList.length
            ? dlList.reduce((acc, t) => acc + (t.dl?.rssiDbm ?? 0), 0) / dlList.length
            : null;
        const ok = list.filter((t) => t.result === "APROVADO").length;
        const worst = dlList.reduce<number | null>(
          (w, t) => (w === null || (t.dl?.rssiDbm ?? -999) < w ? (t.dl?.rssiDbm ?? w) : w),
          null
        );
        const q = avg !== null ? evaluateRssi(avg, thresholds) : "unknown";
        return {
          id: a.id,
          name: a.name,
          tests: list.length,
          avgRssi: avg !== null ? Math.round(avg * 10) / 10 : null,
          worstRssi: worst,
          okPct: list.length ? Math.round((ok / list.length) * 100) : null,
          coverage: coverageLabel(q),
          status: q,
        };
      })
      .filter((a) => a.tests > 0)
      .sort((a, b) => (a.avgRssi ?? -999) - (b.avgRssi ?? -999));

    // Pontos mais críticos (5 piores RSSI)
    const worstPoints = withDl
      .sort((a, b) => (a.dl?.rssiDbm ?? 0) - (b.dl?.rssiDbm ?? 0))
      .slice(0, 5);

    return { total, approved, attention, critical, avgRssi, avgBer, coveragePct, funcPct, byArea, worstPoints };
  }, [filtered, areas, thresholds]);

  const periodLabel = useMemo(() => {
    if (!filtered.length) return "Sem dados no período";
    const first = formatDateTime(filtered[0].createdAt);
    const last = formatDateTime(filtered[filtered.length - 1].createdAt);
    return `${first} até ${last}`;
  }, [filtered]);

  /** Rastreabilidade — evidências que dão confiabilidade ao relatório. */
  const audit = useMemo(() => {
    const withGps = filtered.filter((t) => t.gps);
    const device = withGps.filter((t) =>
      t.gpsSource ? t.gpsSource === "device" : t.gps?.accuracy != null
    );
    const manual = withGps.filter((t) =>
      t.gpsSource ? t.gpsSource === "manual" : t.gps?.accuracy == null
    );
    const accs = device
      .map((t) => t.gps?.accuracy)
      .filter((a): a is number => typeof a === "number");
    const avgAcc = accs.length
      ? Math.round(accs.reduce((s, a) => s + a, 0) / accs.length)
      : null;
    const operators = Array.from(new Set(filtered.map((t) => (maskOps ? maskOperator(t.operator) : t.operator))));
    const issis = Array.from(new Set(filtered.map((t) => t.radioIssi)));
    // Contagem de simulações/treino sobre o total do banco (não do filtro),
    // para que o relatório declare corretamente o que ficou de fora.
    const sim = simCount;
    return {
      total: filtered.length,
      deviceCount: device.length,
      manualCount: manual.length,
      noGps: filtered.length - withGps.length,
      avgAcc,
      operators,
      issis,
      sim,
    };
  }, [filtered, maskOps, simCount]);

  const exportReport = (kind: "csv" | "json") => {
    if (!filtered.length) {
      toast({ title: "Nada para exportar", description: "Sem testes no período selecionado." });
      return;
    }
    if (kind === "json") {
      const payload = {
        geradoEm: new Date().toISOString(),
        empresa: meta.companyName,
        cliente: meta.clientName,
        projeto: meta.projectName,
        periodo: periodLabel,
        limiares: thresholds,
        resumo: {
          totalTestes: summary.total,
          aprovados: summary.approved,
          atencao: summary.attention,
          criticos: summary.critical,
          rssiMedioDl: summary.avgRssi,
          berMedio: summary.avgBer,
          coberturaOperacionalPct: summary.coveragePct,
          funcionamentoPct: summary.funcPct,
        },
        porArea: summary.byArea,
        // A privacidade (LGPD) precisa valer para TODOS os formatos: o JSON
        // é o arquivo com maior chance de ser reencaminhado ao cliente final.
        testes: filtered.map((t) => ({
          ...t,
          operator: maskOps ? maskOperator(t.operator) : t.operator,
        })),
      };
      downloadBlob(JSON.stringify(payload, null, 2), "application/json", "relatorio-cobertura-tetra.json");
    } else {
      const header = [
        "Data/Hora", "Operador", "Tipo", "Área", "Estação", "ISSI",
        "Latitude", "Longitude", "Precisão GPS (m)", "Origem GPS",
        "RSSI DL (dBm)", "BER (%)", "MOS", "Resultado", "Simulação", "Observações",
      ];
      const rows = filtered.map((t) => [
        formatDateTime(t.createdAt), maskOps ? maskOperator(t.operator) : t.operator, TYPE_LABEL[t.type], areaName(t.areaId),
        stationName(t.stationId), t.radioIssi,
        typeof t.gps?.lat === "number" ? t.gps.lat.toFixed(6) : "",
        typeof t.gps?.lng === "number" ? t.gps.lng.toFixed(6) : "",
        t.gps?.accuracy ?? "",
        t.gps ? (t.gpsSource ? (t.gpsSource === "device" ? "GPS do aparelho" : "Digitada manualmente") : t.gps.accuracy != null ? "GPS do aparelho" : "Digitada manualmente") : "",
        t.dl?.rssiDbm ?? "", t.dl?.berPercent ?? "",
        t.dl?.mos ?? "", RESULT_LABEL[t.result], t.simulated ? "Sim" : "Não", t.notes ?? "",
      ]);
      const csv = [header, ...rows].map((r) => r.map(csvCell).join(";")).join("\r\n");
      downloadBlob("\uFEFF" + csv, "text/csv;charset=utf-8", "relatorio-cobertura-tetra.csv");
    }
    toast({ title: kind === "json" ? "JSON exportado" : "CSV exportado" });
  };

  const statusColor = (s: string) =>
    s === "excellent" || s === "good"
      ? "text-emerald-600 dark:text-emerald-400"
      : s === "fair"
        ? "text-amber-600 dark:text-amber-400"
        : s === "unknown"
          ? "text-muted-foreground"
          : "text-red-600 dark:text-red-400";

  return (
    <div className="space-y-4">
      {/* Filtros (não saem na impressão) */}
      <Card className="print:hidden">
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Relatório de cobertura e funcionamento</CardTitle>
          <CardDescription>
            Configure o cabeçalho, filtre o período e gere a versão para o cliente
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1.5">
              <Label htmlFor="r-client">Cliente</Label>
              <Input
                id="r-client"
                value={meta.clientName}
                onChange={(e) => setMeta({ clientName: e.target.value })}
                placeholder="Nome do cliente final"
                className="h-11"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="r-from">De</Label>
              <Input id="r-from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="h-11" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="r-to">Até</Label>
              <Input id="r-to" type="date" value={to} onChange={(e) => setTo(e.target.value)} className="h-11" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="r-area">Área</Label>
              <select
                id="r-area"
                value={fArea}
                onChange={(e) => setFArea(e.target.value)}
                className="h-11 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="all">Todas as áreas</option>
                {areas.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex items-center justify-between gap-3 rounded-lg border border-dashed p-3">
            <div>
              <Label htmlFor="r-sim">Incluir simulações (treino)</Label>
              <p className="text-xs text-muted-foreground">
                Testes marcados como simulação saem do relatório, do painel e do mapa por padrão.
              </p>
            </div>
            <Switch id="r-sim" checked={includeSim} onCheckedChange={setIncludeSim} />
          </div>
          <div className="flex items-center justify-between gap-3 rounded-lg border border-dashed p-3">
            <div>
              <Label htmlFor="r-priv">Mascarar nomes dos operadores</Label>
              <p className="text-xs text-muted-foreground">
                {maskOps
                  ? "Ativo — nomes aparecem abreviados (ex.: “João S.”) no PDF e no CSV (privacidade/LGPD)."
                  : "Inativo — nomes completos no relatório. Ative ao compartilhar fora da equipe."}
              </p>
            </div>
            <Switch id="r-priv" checked={maskOps} onCheckedChange={(v) => setPrivacy({ maskOperators: v })} />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => window.print()} className="h-11">
              <Printer className="mr-2 h-4 w-4" />
              Imprimir / Salvar PDF
            </Button>
            <Button variant="outline" onClick={() => exportReport("csv")} className="h-11">
              <Download className="mr-2 h-4 w-4" />
              CSV
            </Button>
            <Button variant="outline" onClick={() => exportReport("json")} className="h-11">
              <FileText className="mr-2 h-4 w-4" />
              JSON completo
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Documento do relatório (imprimível) */}
      <Card className="print:border-0 print:shadow-none">
        <CardContent className="pt-6">
          <div className="space-y-5">
            {/* Cabeçalho */}
            <div className="flex flex-wrap items-start justify-between gap-3 border-b-2 border-aldak-blue pb-4">
              <div>
                <p className="text-lg font-bold tracking-tight">{meta.companyName}</p>
                <p className="text-sm font-semibold">{meta.projectName}</p>
                <p className="text-sm text-muted-foreground">
                  Drive test — Testes de Downlink (DL) e Uplink (UL) · Rede TETRA DAMM
                </p>
              </div>
              <div className="text-right text-sm">
                {meta.clientName ? (
                  <p>
                    <span className="font-semibold">Cliente:</span> {meta.clientName}
                  </p>
                ) : null}
                <p>
                  <span className="font-semibold">Período:</span> {periodLabel}
                </p>
                <p className="text-muted-foreground">
                  Emitido em {new Date().toLocaleDateString("pt-BR")}
                </p>
              </div>
            </div>

            {/* Resumo executivo */}
            <div>
              <h3 className="mb-2 text-base font-semibold">1. Resumo executivo</h3>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <MiniKpi label="Testes no período" value={String(summary.total)} />
                <MiniKpi
                  label="Cobertura operacional DL"
                  value={summary.coveragePct !== null ? `${Math.round(summary.coveragePct)}%` : "—"}
                  hint={`RSSI ≥ ${thresholds.rssiMin} dBm`}
                  tone={summary.coveragePct !== null ? (summary.coveragePct >= 90 ? "ok" : summary.coveragePct >= 70 ? "warn" : "crit") : undefined}
                />
                <MiniKpi
                  label="Funcionamento (aprovados)"
                  value={summary.funcPct !== null ? `${Math.round(summary.funcPct)}%` : "—"}
                  hint={`${summary.approved} de ${summary.total} testes`}
                  tone={summary.funcPct !== null ? (summary.funcPct >= 90 ? "ok" : summary.funcPct >= 70 ? "warn" : "crit") : undefined}
                />
                <MiniKpi
                  label="RSSI DL médio"
                  value={summary.avgRssi !== null ? `${summary.avgRssi.toFixed(1)} dBm` : "—"}
                  hint={summary.avgBer !== null ? `BER médio ${summary.avgBer.toFixed(2)}%` : undefined}
                />
              </div>
              <p className="mt-3 text-sm text-muted-foreground">
                Este relatório consolida o <strong>drive test</strong> realizado para verificar a
                cobertura e a qualidade da comunicação por rádio (rede TETRA) nas áreas operacionais
                do cliente — garantindo que as equipes trabalhem com comunicação segura e contínua,
                onde a falha não é uma opção. Critérios adotados (configuráveis): cobertura
                operacional com RSSI ≥ {thresholds.rssiMin} dBm; qualidade boa com BER ≤ {thresholds.berGood}% e
                áudio MOS ≥ {thresholds.mosGood}; sensibilidade de referência TETRA ≈ {thresholds.rssiNoCoverage} dBm
                (abaixo: sem cobertura).
              </p>
            </div>

            <Separator className="print:bg-black/20" />

            {/* Por área */}
            <div>
              <h3 className="mb-2 text-base font-semibold">2. Cobertura por área operacional</h3>
              {summary.byArea.length === 0 ? (
                <p className="text-sm text-muted-foreground">Sem dados no período.</p>
              ) : (
                <div className="overflow-x-auto rounded-lg border">
                  <table className="w-full text-sm">
                    <thead className="bg-muted/60">
                      <tr>
                        <th className="p-2 text-left font-medium">Área</th>
                        <th className="p-2 text-right font-medium">Testes</th>
                        <th className="p-2 text-right font-medium">RSSI médio</th>
                        <th className="p-2 text-right font-medium">Pior ponto</th>
                        <th className="p-2 text-right font-medium">Aprov.</th>
                        <th className="p-2 text-left font-medium">Classificação</th>
                      </tr>
                    </thead>
                    <tbody>
                      {summary.byArea.map((a) => (
                        <tr key={a.id} className="border-t">
                          <td className="p-2 font-medium">{a.name}</td>
                          <td className="p-2 text-right">{a.tests}</td>
                          <td className="p-2 text-right">{a.avgRssi !== null ? `${a.avgRssi} dBm` : "—"}</td>
                          <td className={cn("p-2 text-right", a.worstRssi !== null && a.worstRssi < thresholds.rssiMin ? "font-semibold text-red-600 dark:text-red-400" : "")}>
                            {a.worstRssi !== null ? `${a.worstRssi} dBm` : "—"}
                          </td>
                          <td className="p-2 text-right">{a.okPct !== null ? `${a.okPct}%` : "—"}</td>
                          <td className={cn("p-2 font-medium", statusColor(a.status))}>{a.coverage}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Pontos críticos */}
            {summary.worstPoints.length > 0 && (
              <div>
                <h3 className="mb-2 text-base font-semibold">3. Pontos com menor nível de sinal</h3>
                <ul className="space-y-1 text-sm">
                  {summary.worstPoints.map((t) => (
                    <li key={t.id} className="flex flex-wrap items-center gap-2">
                      <span className="rounded bg-red-100 px-1.5 py-0.5 font-mono text-xs font-semibold text-red-800">
                        {t.dl?.rssiDbm} dBm
                      </span>
                      <span className="font-medium">{areaName(t.areaId)}</span>
                      <span className="text-muted-foreground">
                        · ISSI {t.radioIssi} · {stationName(t.stationId)} · {formatDateTime(t.createdAt)}
                      </span>
                      {t.notes ? <span className="text-muted-foreground">— “{t.notes}”</span> : null}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Como interpretar os níveis de sinal (para leigos) */}
            <div>
              <h3 className="mb-2 text-base font-semibold">4. Como interpretar os níveis de sinal</h3>
              <ul className="space-y-2 text-sm">
                {signalLevels.map((l) => (
                  <li key={l.key} className="flex items-start gap-2">
                    <span
                      className="mt-1 h-3 w-3 shrink-0 rounded-full border-2 border-white shadow-sm"
                      style={{ backgroundColor: l.color }}
                      aria-hidden="true"
                    />
                    <span>
                      <strong>{l.name}</strong>{" "}
                      <span className="font-mono text-xs text-muted-foreground">({l.range})</span> —{" "}
                      {l.meaning}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-xs text-muted-foreground">
                A classificação de cada teste (Aprovado / Atenção / Crítico) combina o nível de
                sinal com a qualidade do áudio (MOS), os erros de transmissão (BER) e o
                funcionamento do uplink — o pior indicador define o resultado.
              </p>
            </div>

            {/* Rastreabilidade das medições */}
            <div>
              <h3 className="mb-2 text-base font-semibold">5. Rastreabilidade das medições</h3>
              <ul className="space-y-1 text-sm">
                <li>
                  · {audit.total} medições no período, das quais {audit.deviceCount} georreferenciadas
                  pelo GPS do aparelho coletor
                  {audit.avgAcc !== null ? ` (precisão média ±${audit.avgAcc} m)` : ""}
                  {audit.manualCount > 0 ? `, ${audit.manualCount} com coordenada digitada manualmente` : ""}
                  {audit.noGps > 0 ? ` e ${audit.noGps} sem posição (ponto fixo identificado por área)` : ""}.
                </li>
                <li>
                  · Operadores: {audit.operators.join(", ") || "—"} · {audit.issis.length} rádio(s)
                  distinto(s) pelo ISSI.
                  {maskOps ? " (nomes abreviados por privacidade — lista nominal disponível na planilha interna da equipe)" : ""}
                </li>
                <li>
                  · {includeSim
                    ? `Inclui ${audit.sim} medição(ões) de simulação/treino, identificadas na coluna “Simulação”.`
                    : `Medições de simulação/treino (${audit.sim}) não fazem parte deste relatório.`}
                </li>
              </ul>
              <p className="mt-2 text-xs text-muted-foreground">
                Cada medição preserva data/hora, operador, ISSI, coordenadas, precisão e origem do
                posicionamento. Os dados brutos (JSON exportável) permitem auditoria integral sob
                demanda do cliente.
              </p>
            </div>

            {/* Rodapé */}
            <div className="border-t pt-3 text-xs text-muted-foreground">
              Relatório gerado pelo app ALDAK Tecnologia — drive test TETRA. Empresa:{" "}
              {meta.companyName}. Medições realizadas em campo com terminais TETRA; resultados
              consolidados conforme limiares configurados no aplicativo. Posicionamento pelo GPS
              do aparelho coletor; coordenadas digitadas manualmente estão identificadas nos
              dados brutos.
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function MiniKpi({
  label,
  value,
  hint,
  tone,
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: "ok" | "warn" | "crit";
}) {
  return (
    <div className="rounded-lg border p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p
        className={cn(
          "mt-1 text-xl font-bold tracking-tight",
          tone === "ok" && "text-emerald-600 dark:text-emerald-400",
          tone === "warn" && "text-amber-600 dark:text-amber-400",
          tone === "crit" && "text-red-600 dark:text-red-400"
        )}
      >
        {value}
      </p>
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}



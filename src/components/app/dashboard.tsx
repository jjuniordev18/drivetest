"use client";

import { useMemo } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Radio, SignalHigh, ClipboardCheck, TriangleAlert, Wifi, Gauge } from "lucide-react";
import { useAppStore } from "@/lib/store";
import { useThemeStore, type Theme } from "@/lib/theme";
import {
  evaluateDl,
  evaluateRssi,
  evaluateUl,
  formatDateTime,
  QUALITY_LABEL,
  TYPE_LABEL,
} from "@/lib/evaluation";
import { ResultBadge } from "./status-badges";
import { SignalLegend } from "./signal-legend";
import { cn } from "@/lib/utils";

// Cores dos gráficos por tema — o navy #083890 some sobre fundo escuro,
// então o modo black (grafite) usa azul aço e tons mais claros da mesma família.
const CHART_PALETTES: Record<
  Theme,
  { grid: string; axis: string; blue: string; green: string; amber: string; red: string }
> = {
  light: {
    grid: "#e5e9f2",
    axis: "#64748b",
    blue: "#083890",
    green: "#059669",
    amber: "#d97706",
    red: "#dc2626",
  },
  dark: {
    grid: "#2a2f37",
    axis: "#99a1ad",
    blue: "#6e97f0",
    green: "#34d399",
    amber: "#fbbf24",
    red: "#f87171",
  },
};

const TOOLTIP_STYLE = {
  backgroundColor: "var(--popover)",
  border: "1px solid var(--border)",
  borderRadius: "8px",
  color: "var(--popover-foreground)",
  fontSize: "12px",
  boxShadow: "0 4px 12px rgba(0,0,0,0.25)",
};

export function Dashboard() {
  const tests = useAppStore((s) => s.tests);
  const stations = useAppStore((s) => s.stations);
  const areas = useAppStore((s) => s.areas);
  const thresholds = useAppStore((s) => s.thresholds);
  const theme = useThemeStore((s) => s.theme);
  const pal = CHART_PALETTES[theme];

  const stats = useMemo(() => {
    // Testes de simulação/treino não entram nos indicadores operacionais.
    const real = tests.filter((t) => !t.simulated);
    const simCount = tests.length - real.length;
    const total = real.length;
    const approved = real.filter((t) => t.result === "APROVADO").length;
    const attention = real.filter((t) => t.result === "ATENCAO").length;
    const critical = real.filter((t) => t.result === "CRITICO").length;
    const withDl = real.filter((t) => typeof t.dl?.rssiDbm === "number");
    const avgRssi =
      withDl.length > 0
        ? withDl.reduce((acc, t) => acc + (t.dl?.rssiDbm ?? 0), 0) / withDl.length
        : null;
    const covered = withDl.filter(
      (t) => (t.dl?.rssiDbm ?? -999) >= thresholds.rssiMin
    ).length;
    const coveragePct = withDl.length > 0 ? (covered / withDl.length) * 100 : null;

    // Média de RSSI por área
    const byArea = areas
      .map((a) => {
        const list = real.filter((t) => t.areaId === a.id);
        const dlList = list.filter((t) => typeof t.dl?.rssiDbm === "number");
        const avg =
          dlList.length > 0
            ? dlList.reduce((acc, t) => acc + (t.dl?.rssiDbm ?? 0), 0) / dlList.length
            : null;
        const okCount = list.filter((t) => t.result === "APROVADO").length;
        const margin =
          avg !== null ? Math.round((avg - thresholds.rssiMin) * 10) / 10 : null;
        return {
          name: a.name,
          avgRssi: avg !== null ? Math.round(avg * 10) / 10 : null,
          margin,
          tests: list.length,
          okPct: list.length > 0 ? Math.round((okCount / list.length) * 100) : null,
        };
      })
      .filter((a) => a.tests > 0);

    const resultDist = [
      { name: "Aprovado", key: "APROVADO", value: approved },
      { name: "Atenção", key: "ATENCAO", value: attention },
      { name: "Crítico", key: "CRITICO", value: critical },
    ].filter((r) => r.value > 0);

    // Taxa de aprovação por estação
    const byStation = stations
      .map((st) => {
        const list = real.filter((t) => t.stationId === st.id);
        const ok = list.filter((t) => t.result === "APROVADO").length;
        return {
          name: st.name.split("—")[0].trim(),
          aprovados: ok,
          total: list.length,
          pct: list.length ? Math.round((ok / list.length) * 100) : 0,
        };
      })
      .filter((s) => s.total > 0);

    return { total, approved, attention, critical, avgRssi, coveragePct, byArea, resultDist, byStation, withDlCount: withDl.length, simCount };
  }, [tests, areas, stations, thresholds]);

  const recent = useMemo(
    () =>
      [...tests]
        .filter((t) => !t.simulated)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .slice(0, 6),
    [tests]
  );

  const areaName = (id: string) => areas.find((a) => a.id === id)?.name ?? "—";
  const stationName = (id: string) => stations.find((s) => s.id === id)?.name ?? "—";

  const kpis = [
    {
      label: "Testes coletados",
      value: String(stats.total),
      icon: ClipboardCheck,
      hint: stats.simCount > 0
        ? `${stats.simCount} simulação(ões) de treino excluída(s)`
        : `${stats.withDlCount} com medição de downlink`,
    },
    {
      label: "Aprovação geral",
      value: stats.total > 0 ? `${Math.round((stats.approved / stats.total) * 100)}%` : "—",
      icon: Radio,
      hint: `${stats.approved} aprovados`,
    },
    {
      label: "Cobertura operacional DL",
      value: stats.coveragePct !== null ? `${Math.round(stats.coveragePct)}%` : "—",
      icon: SignalHigh,
      hint: `RSSI ≥ ${thresholds.rssiMin} dBm`,
    },
    {
      label: "RSSI DL médio",
      value: stats.avgRssi !== null ? `${stats.avgRssi.toFixed(1)} dBm` : "—",
      icon: Wifi,
      hint: "Nível médio recebido",
    },
    {
      label: "Pontos de atenção",
      value: String(stats.attention + stats.critical),
      icon: TriangleAlert,
      hint: `${stats.critical} críticos`,
    },
  ];

  return (
    <div className="space-y-6">
      {/* KPIs */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-5">
        {kpis.map((k) => (
          <Card key={k.label} className="p-4">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-muted-foreground">{k.label}</p>
              <k.icon className="h-4 w-4 text-aldak-blue" aria-hidden="true" />
            </div>
            <p className="mt-2 text-2xl font-bold tracking-tight">{k.value}</p>
            <p className="text-xs text-muted-foreground">{k.hint}</p>
          </Card>
        ))}
      </div>

      {/* Gráficos */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Margem de cobertura por área</CardTitle>
            <CardDescription>
              RSSI médio menos o mínimo operacional ({thresholds.rssiMin} dBm) — quanto maior, melhor
            </CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            {stats.byArea.length === 0 ? (
              <EmptyChart />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats.byArea} margin={{ top: 8, right: 8, left: -16, bottom: 8 }}>
                  <CartesianGrid stroke={pal.grid} strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 11, fill: pal.axis }}
                    interval={0}
                    tickFormatter={(v: string) => (v.length > 14 ? v.slice(0, 13) + "…" : v)}
                  />
                  <YAxis tick={{ fontSize: 11, fill: pal.axis }} unit=" dB" allowDecimals={false} />
                  <Tooltip
                    contentStyle={TOOLTIP_STYLE}
                    labelStyle={{ color: "var(--popover-foreground)" }}
                    itemStyle={{ color: "var(--popover-foreground)" }}
                    formatter={(value: number | string) => (
                      <div>
                        <div>Margem sobre o mínimo: {value} dB</div>
                      </div>
                    )}
                    labelFormatter={() => ""}
                    cursor={{ fill: theme === "dark" ? "rgba(108,143,240,0.08)" : "rgba(8,56,144,0.05)" }}
                  />
                  <ReferenceLine y={0} stroke={pal.red} strokeDasharray="4 4" />
                  <Bar dataKey="margin" radius={[4, 4, 0, 0]}>
                    {stats.byArea.map((entry) => (
                      <Cell
                        key={entry.name}
                        fill={
                          entry.margin !== null && entry.margin >= thresholds.rssiGood - thresholds.rssiMin
                            ? pal.green
                            : entry.margin !== null && entry.margin >= 0
                              ? pal.amber
                              : pal.red
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <div className="grid gap-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Distribuição de resultados</CardTitle>
            </CardHeader>
            <CardContent className="h-44">
              {stats.resultDist.length === 0 ? (
                <EmptyChart />
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={stats.resultDist}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={40}
                      outerRadius={65}
                      paddingAngle={3}
                    >
                      {stats.resultDist.map((e) => (
                        <Cell
                          key={e.key}
                          fill={
                            e.key === "APROVADO"
                              ? pal.green
                              : e.key === "ATENCAO"
                                ? pal.amber
                                : pal.red
                          }
                        />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={TOOLTIP_STYLE} labelStyle={{ color: "var(--popover-foreground)" }} itemStyle={{ color: "var(--popover-foreground)" }} />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Aprovação por estação-base</CardTitle>
            </CardHeader>
            <CardContent className="h-44">
              {stats.byStation.length === 0 ? (
                <EmptyChart />
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={stats.byStation} layout="vertical" margin={{ top: 4, right: 24, left: 24, bottom: 4 }}>
                    <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 11, fill: pal.axis }} unit="%" />
                    <YAxis type="category" dataKey="name" width={70} tick={{ fontSize: 11, fill: pal.axis }} />
                    <Tooltip
                      contentStyle={TOOLTIP_STYLE}
                      labelStyle={{ color: "var(--popover-foreground)" }}
                      itemStyle={{ color: "var(--popover-foreground)" }}
                      cursor={{ fill: theme === "dark" ? "rgba(108,143,240,0.08)" : "rgba(8,56,144,0.05)" }}
                    />
                    <Bar dataKey="pct" radius={[0, 4, 4, 0]} fill={pal.blue} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Resumo por área */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Situação por área operacional</CardTitle>
          <CardDescription>Média de RSSI e percentual de aprovação</CardDescription>
        </CardHeader>
        <CardContent>
          {stats.byArea.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Nenhum teste coletado ainda. Registre testes na aba “Novo Teste”.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Área</TableHead>
                    <TableHead className="text-right">Testes</TableHead>
                    <TableHead className="text-right">RSSI DL médio</TableHead>
                    <TableHead className="text-right">Aprovação</TableHead>
                    <TableHead className="text-right">Situação</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {stats.byArea.map((a) => {
                    const q =
                      a.avgRssi !== null ? evaluateRssi(a.avgRssi, thresholds) : "unknown";
                    return (
                      <TableRow key={a.name}>
                        <TableCell className="font-medium">{a.name}</TableCell>
                        <TableCell className="text-right">{a.tests}</TableCell>
                        <TableCell className="text-right">
                          {a.avgRssi !== null ? `${a.avgRssi} dBm` : "—"}
                        </TableCell>
                        <TableCell className="text-right">
                          {a.okPct !== null ? `${a.okPct}%` : "—"}
                        </TableCell>
                        <TableCell className="text-right">
                          <span
                            className={cn(
                              "inline-flex items-center gap-1.5 text-sm font-medium",
                              q === "excellent" || q === "good"
                                ? "text-emerald-600"
                                : q === "fair"
                                  ? "text-amber-600"
                                  : q === "unknown"
                                    ? "text-muted-foreground"
                                    : "text-red-600"
                            )}
                          >
                            <span
                              className={cn(
                                "h-2 w-2 rounded-full",
                                q === "excellent" || q === "good"
                                  ? "bg-emerald-500"
                                  : q === "fair"
                                    ? "bg-amber-500"
                                    : q === "unknown"
                                      ? "bg-gray-400"
                                      : "bg-red-500"
                              )}
                            />
                            {q === "excellent" || q === "good"
                              ? "Cobertura boa"
                              : q === "fair"
                                ? "Cobertura regular"
                                : q === "unknown"
                                  ? "—"
                                  : "Cobertura deficiente"}
                          </span>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Últimos testes */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Últimos testes registrados</CardTitle>
        </CardHeader>
        <CardContent>
          {recent.length === 0 ? (
            <p className="text-sm text-muted-foreground">Sem registros.</p>
          ) : (
            <div className="max-h-96 space-y-2 overflow-y-auto pr-1">
              {recent.map((t) => (
                <div
                  key={t.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium">{areaName(t.areaId)}</span>
                      <ResultBadge result={t.result} />
                      <span className="text-xs text-muted-foreground">{TYPE_LABEL[t.type]}</span>
                    </div>
                    <p className="truncate text-xs text-muted-foreground">
                      {stationName(t.stationId)} · ISSI {t.radioIssi} · {formatDateTime(t.createdAt)}
                      {t.dl ? ` · ${t.dl.rssiDbm} dBm` : ""}
                      {t.ul ? ` · UL (${t.ul.method})` : ""}
                      {t.dl ? ` · DL ${QUALITY_LABEL[evaluateDl(t.dl, thresholds)]}` : ""}
                      {t.ul ? ` · UL ${QUALITY_LABEL[evaluateUl(t.ul, thresholds)]}` : ""}
                    </p>
                  </div>
                  <Gauge className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Legenda dos níveis de sinal — linguagem simples para leigos */}
      <SignalLegend variant="dots" className="px-1" />
    </div>
  );
}

function EmptyChart() {
  return (
    <div className="flex h-full items-center justify-center">
      <p className="text-sm text-muted-foreground">Sem dados — registre testes para visualizar.</p>
    </div>
  );
}

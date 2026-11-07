import type {
  DlData,
  Quality,
  TestRecord,
  TestResult,
  Thresholds,
  UlData,
} from "./types";

// ---------------------------------------------------------------------------
// Lógica de avaliação técnica dos testes DL/UL
// Referências: DAMM TetraFlex 8.10 (Parte 4 — Referência técnica RF)
// - Sensibilidade de referência típica de um MS TETRA: aprox. -103 dBm (estático)
// - BER medido por classes; MER para verificação de modulação da portadora
// ---------------------------------------------------------------------------

export const DEFAULT_THRESHOLDS: Thresholds = {
  rssiExcellent: -75,
  rssiGood: -85,
  rssiMin: -95,
  rssiNoCoverage: -105,
  berGood: 1,
  berMax: 3,
  mosGood: 4,
  mosMin: 3,
  sdsLatencyGoodMs: 2000,
  sdsLatencyMaxMs: 5000,
};

export const QUALITY_LABEL: Record<Quality, string> = {
  excellent: "Excelente",
  good: "Bom",
  fair: "Regular",
  critical: "Crítico",
  nocoverage: "Sem cobertura",
  unknown: "—",
};

export const RESULT_LABEL: Record<TestResult, string> = {
  APROVADO: "Aprovado",
  ATENCAO: "Atenção",
  CRITICO: "Crítico",
};

export const TYPE_LABEL: Record<string, string> = {
  DL: "Downlink",
  UL: "Uplink",
  DL_UL: "DL + UL",
};

export const UL_METHOD_LABEL: Record<string, string> = {
  PTT: "Chamada PTT (verificação em grupo)",
  SDS: "SDS round-trip (mensagem)",
  BS_REPORT: "Relatório da estação-base",
};

/** Avalia o RSSI de acordo com os limiares configurados. */
export function evaluateRssi(rssi: number, t: Thresholds): Quality {
  // Number.isFinite (e não `typeof === "number"`) porque NaN passa no typeof e
  // cairia em "sem cobertura" → CRÍTICO, contaminando médias e cobertura.
  if (!Number.isFinite(rssi)) return "unknown";
  if (rssi >= t.rssiExcellent) return "excellent";
  if (rssi >= t.rssiGood) return "good";
  if (rssi >= t.rssiMin) return "fair";
  if (rssi >= t.rssiNoCoverage) return "critical";
  return "nocoverage";
}

/** Avalia o BER (%) — quanto menor, melhor. */
export function evaluateBer(ber: number, t: Thresholds): Quality {
  if (!Number.isFinite(ber)) return "unknown";
  if (ber <= t.berGood) return "good";
  if (ber <= t.berMax) return "fair";
  return "critical";
}

/** Avalia a qualidade de áudio MOS (1-5). */
export function evaluateMos(mos: number, t: Thresholds): Quality {
  if (!Number.isFinite(mos)) return "unknown";
  if (mos >= t.mosGood) return "good";
  if (mos >= t.mosMin) return "fair";
  return "critical";
}

/** Avalia a latência SDS round-trip (ms). */
export function evaluateLatency(ms: number, t: Thresholds): Quality {
  if (!Number.isFinite(ms)) return "unknown";
  if (ms <= t.sdsLatencyGoodMs) return "good";
  if (ms <= t.sdsLatencyMaxMs) return "fair";
  return "critical";
}

/** Converte uma qualidade individual em severidade numérica (0 = melhor). */
function severity(q: Quality): number {
  switch (q) {
    case "excellent":
    case "good":
      return 0;
    case "fair":
      return 1;
    case "critical":
    case "nocoverage":
      return 2;
    default:
      return -1;
  }
}

/** Consolidar indicadores DL em uma qualidade geral. */
export function evaluateDl(dl: DlData | undefined, t: Thresholds): Quality {
  if (!dl) return "unknown";
  const parts: Quality[] = [];
  if (Number.isFinite(dl.rssiDbm)) parts.push(evaluateRssi(dl.rssiDbm as number, t));
  if (Number.isFinite(dl.berPercent)) parts.push(evaluateBer(dl.berPercent as number, t));
  if (Number.isFinite(dl.mos)) parts.push(evaluateMos(dl.mos as number, t));
  if (!parts.length) return "unknown";
  return parts.reduce((worst, q) => (severity(q) > severity(worst) ? q : worst), "good");
}

/** Consolidar indicadores UL em uma qualidade geral. */
export function evaluateUl(ul: UlData | undefined, t: Thresholds): Quality {
  if (!ul) return "unknown";
  const parts: Quality[] = [];
  if (ul.method === "PTT") {
    parts.push(ul.success ? "good" : "critical");
  }
  if (ul.method === "SDS") {
    if (ul.success === false) {
      parts.push("critical");
    } else if (Number.isFinite(ul.latencyMs)) {
      parts.push(evaluateLatency(ul.latencyMs as number, t));
    } else {
      // SDS completada com sucesso, sem latência informada: a chamada FUNCIONOU.
      // Sem este ramo o teste caía em "unknown" → ATENÇÃO, e uma SDS bem-sucedida
      // era registrada como falha no painel e no relatório do cliente.
      parts.push("good");
    }
  }
  if (ul.method === "BS_REPORT" && Number.isFinite(ul.rssiDbm)) {
    parts.push(evaluateRssi(ul.rssiDbm as number, t));
  }
  if (!parts.length) return "unknown";
  return parts.reduce((worst, q) => (severity(q) > severity(worst) ? q : worst), "good");
}

/** Resultado geral do teste: pior indicador medido vence. */
export function evaluateTest(
  dl: DlData | undefined,
  ul: UlData | undefined,
  t: Thresholds
): TestResult {
  const qs = [evaluateDl(dl, t), evaluateUl(ul, t)];
  const valid = qs.filter((q) => severity(q) >= 0);
  if (!valid.length) return "ATENCAO";
  const worst = valid.reduce((w, q) => (severity(q) > severity(w) ? q : w), "good" as Quality);
  if (severity(worst) >= 2) return "CRITICO";
  if (severity(worst) === 1) return "ATENCAO";
  return "APROVADO";
}

/** Cor dos badges/indicadores por qualidade. */
export function qualityColor(q: Quality): string {
  switch (q) {
    case "excellent":
      return "text-emerald-600";
    case "good":
      return "text-emerald-600";
    case "fair":
      return "text-amber-600";
    case "critical":
      return "text-red-600";
    case "nocoverage":
      return "text-red-700";
    default:
      return "text-muted-foreground";
  }
}

export function qualityBadgeClass(q: Quality): string {
  switch (q) {
    case "excellent":
    case "good":
      return "bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/70 dark:text-emerald-300 dark:border-emerald-800";
    case "fair":
      return "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/70 dark:text-amber-300 dark:border-amber-800";
    case "critical":
      return "bg-red-100 text-red-800 border-red-200 dark:bg-red-950/70 dark:text-red-300 dark:border-red-800";
    case "nocoverage":
      return "bg-red-100 text-red-900 border-red-300 dark:bg-red-950/70 dark:text-red-300 dark:border-red-800";
    default:
      return "bg-muted text-muted-foreground border-border";
  }
}

export function resultBadgeClass(r: TestResult): string {
  switch (r) {
    case "APROVADO":
      return "bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/70 dark:text-emerald-300 dark:border-emerald-800";
    case "ATENCAO":
      return "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/70 dark:text-amber-300 dark:border-amber-800";
    case "CRITICO":
      return "bg-red-100 text-red-800 border-red-200 dark:bg-red-950/70 dark:text-red-300 dark:border-red-800";
  }
}

/** Classificação de cobertura (para relatório do cliente). */
export function coverageLabel(q: Quality): string {
  switch (q) {
    case "excellent":
      return "Cobertura excelente";
    case "good":
      return "Cobertura boa";
    case "fair":
      return "Cobertura regular";
    case "critical":
      return "Cobertura deficiente";
    case "nocoverage":
      return "Sem cobertura";
    default:
      return "Não medido";
  }
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatDateShort(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "2-digit" });
}

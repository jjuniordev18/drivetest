"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useAppStore } from "@/lib/store";
import { cn } from "@/lib/utils";

// ---------------------------------------------------------------------------
// Legenda de níveis de sinal em linguagem simples — para que qualquer pessoa
// (cliente, operador, supervisor) entenda o que é um sinal excelente, bom,
// regular ou ruim, sem conhecimento técnico de RF. Os limites em dBm seguem
// os limiares configurados no app (referência: DAMM TetraFlex 8.10).
// ---------------------------------------------------------------------------

type Level = {
  key: string;
  name: string;
  range: string;
  meaning: string;
  color: string;
  badge: string;
};

export function useSignalLevels(): Level[] {
  const t = useAppStore((s) => s.thresholds);
  return [
    {
      key: "excellent",
      name: "Excelente",
      range: `${t.rssiExcellent} dBm ou mais forte`,
      meaning:
        "Rádio com sinal muito forte. Voz clara, mensagens chegam na hora — comunicação perfeita.",
      color: "#047857",
      badge: "bg-emerald-100 text-emerald-800 border-emerald-200",
    },
    {
      key: "good",
      name: "Bom",
      range: `${t.rssiGood} a ${t.rssiExcellent} dBm`,
      meaning:
        "Comunicação confiável para a operação no dia a dia. Voz entendível e chamadas estáveis.",
      color: "#10b981",
      badge: "bg-emerald-50 text-emerald-700 border-emerald-200",
    },
    {
      key: "fair",
      name: "Regular (mínimo operacional)",
      range: `${t.rssiMin} a ${t.rssiGood} dBm`,
      meaning:
        "Dá para falar, mas pode aparecer ruído ou falhas momentâneas. Atende, porém exige atenção.",
      color: "#d97706",
      badge: "bg-amber-100 text-amber-800 border-amber-200",
    },
    {
      key: "critical",
      name: "Ruim / insuficiente",
      range: `${t.rssiNoCoverage} a ${t.rssiMin} dBm`,
      meaning:
        "Abaixo do mínimo operacional. Chamadas podem cair ou não completar — risco para a equipe.",
      color: "#ea580c",
      badge: "bg-orange-100 text-orange-800 border-orange-200",
    },
    {
      key: "nocoverage",
      name: "Sem cobertura",
      range: `mais fraco que ${t.rssiNoCoverage} dBm`,
      meaning:
        "O rádio não se comunica com a rede TETRA neste ponto. Sem comunicação via rádio.",
      color: "#dc2626",
      badge: "bg-red-100 text-red-800 border-red-200",
    },
  ];
}

/**
 * Legenda dos níveis de sinal.
 * - variant="dots": linha compacta com bolinhas coloridas (painel, mapa).
 * - variant="full": cartão explicativo com faixas em dBm e o significado
 *   de cada nível (relatório do cliente, mapa de cobertura).
 */
export function SignalLegend({
  variant = "dots",
  className,
}: {
  variant?: "dots" | "full";
  className?: string;
}) {
  const levels = useSignalLevels();

  if (variant === "dots") {
    return (
      <div className={cn("flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs", className)}>
        <span className="font-medium text-muted-foreground">Níveis de sinal (RSSI):</span>
        {levels.map((l) => (
          <span key={l.key} className="inline-flex items-center gap-1.5" title={l.meaning}>
            <span
              className="h-3 w-3 rounded-full border-2 border-white shadow-sm"
              style={{ backgroundColor: l.color }}
            />
            {l.name}
          </span>
        ))}
      </div>
    );
  }

  return (
    <Card className={className}>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">Como interpretar os níveis de sinal</CardTitle>
        <CardDescription>
          Guia rápido para quem não trabalha com telecomunicação: o que cada nível significa na
          prática
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="space-y-2.5">
          {levels.map((l) => (
            <li key={l.key} className="flex items-start gap-3">
              <span
                className="mt-0.5 h-4 w-4 shrink-0 rounded-full border-2 border-white shadow-sm"
                style={{ backgroundColor: l.color }}
                aria-hidden="true"
              />
              <div className="min-w-0">
                <p className="text-sm font-semibold">
                  {l.name}{" "}
                  <span className="font-mono text-xs font-normal text-muted-foreground">
                    ({l.range})
                  </span>
                </p>
                <p className="text-sm text-muted-foreground">{l.meaning}</p>
              </div>
            </li>
          ))}
        </ul>
        <p className="mt-3 border-t pt-3 text-xs text-muted-foreground">
          <strong>RSSI</strong> é a força do sinal recebido pelo rádio, medida em dBm — quanto mais
          perto de zero (ex.: −60), mais forte; quanto mais negativo (ex.: −105), mais fraco. A
          avaliação de cada teste combina também a qualidade do áudio (MOS), erros de transmissão
          (BER) e o funcionamento do uplink.
        </p>
      </CardContent>
    </Card>
  );
}

/**
 * Legenda dos resultados consolidados (Aprovado / Atenção / Crítico)
 * com o significado prático de cada um.
 */
export function ResultLegend({ className }: { className?: string }) {
  const items = [
    {
      name: "Aprovado",
      color: "#16a34a",
      meaning: "Rádio e rede funcionam com segurança neste ponto.",
    },
    {
      name: "Atenção",
      color: "#d97706",
      meaning: "Funciona, mas com limitações — vale monitorar / reavaliar.",
    },
    {
      name: "Crítico",
      color: "#dc2626",
      meaning: "Não confiável: exige ação (ajuste de rede, antena ou ponto de cobertura).",
    },
  ];
  return (
    <div className={cn("flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs", className)}>
      <span className="font-medium text-muted-foreground">Resultado do teste:</span>
      {items.map((i) => (
        <span key={i.name} className="inline-flex items-center gap-1.5" title={i.meaning}>
          <span
            className="h-3 w-3 rounded-full border-2 border-white shadow-sm"
            style={{ backgroundColor: i.color }}
          />
          {i.name} — {i.meaning}
        </span>
      ))}
    </div>
  );
}

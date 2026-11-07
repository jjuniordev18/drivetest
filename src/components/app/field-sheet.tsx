"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Printer, X } from "lucide-react";
import { useAppStore } from "@/lib/store";
import { useSignalLevels } from "@/components/app/signal-legend";

// ---------------------------------------------------------------------------
// Folha de Campo — passo a passo impresso para quem realiza a coleta.
// Baseada na metodologia oficial de drive test da ALDAK (verificação prática
// do desempenho de cobertura do sistema implantado, com coleta de RSSI e
// coordenadas geográficas). Pode ser impressa direto do navegador e levada
// para o campo; inclui escala de sinal e registro em papel de reserva.
// ---------------------------------------------------------------------------

function CheckItem({ children }: { children: React.ReactNode }) {
  return (
    <li className="flex items-start gap-2.5">
      <span
        className="mt-0.5 h-3.5 w-3.5 shrink-0 rounded-[3px] border-[1.5px] border-gray-500"
        aria-hidden="true"
      />
      <span className="text-[13px] leading-snug">{children}</span>
    </li>
  );
}

function Step({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <li className="flex items-start gap-2.5">
      <span
        className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-aldak-navy text-[11px] font-bold text-white"
        aria-hidden="true"
      >
        {n}
      </span>
      <span className="text-[13px] leading-snug">{children}</span>
    </li>
  );
}

function SectionTitle({ n, title, hint }: { n: number; title: string; hint?: string }) {
  return (
    <div className="mb-2 flex items-baseline gap-2 border-b-2 border-aldak-navy pb-1">
      <span className="text-sm font-black text-aldak-navy">{n}.</span>
      <h2 className="text-sm font-extrabold uppercase tracking-wide text-aldak-navy">{title}</h2>
      {hint && <span className="ml-auto text-[11px] font-normal text-gray-500">{hint}</span>}
    </div>
  );
}

function FillLine({ label, width = "w-40" }: { label: string; width?: string }) {
  return (
    <span className="inline-flex items-baseline gap-1 text-[12px]">
      <span className="font-semibold text-gray-700">{label}:</span>
      <span className={`inline-block border-b border-gray-500 ${width}`}>&nbsp;</span>
    </span>
  );
}

export function FieldSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const meta = useAppStore((s) => s.meta);
  const levels = useSignalLevels();

  // Trava o scroll do fundo enquanto a folha está aberta
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  if (!open) return null;

  return (
    <div className="field-sheet fixed inset-0 z-50 overflow-y-auto bg-gray-100/95 backdrop-blur-sm print:static print:overflow-visible print:bg-white">
      <div className="mx-auto max-w-3xl px-3 py-4 print:max-w-none print:p-0">
        {/* Barra de ações (não imprime) */}
        <div className="mb-3 flex flex-col gap-2 print:hidden sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm font-semibold text-gray-700">
            Folha de Campo — siga esta ordem em cada ponto para uma coleta confiável
          </p>
          <div className="flex shrink-0 gap-2">
            <Button size="sm" className="h-9" onClick={() => window.print()}>
              <Printer className="mr-1.5 h-4 w-4" />
              Imprimir / Salvar PDF
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="h-9"
              onClick={onClose}
              aria-label="Fechar folha de campo"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Folha */}
        <div className="rounded-lg border bg-white p-5 shadow-sm print:rounded-none print:border-0 print:p-0 print:shadow-none">
          {/* Cabeçalho */}
          <div className="flex items-start justify-between gap-3 border-b-4 border-aldak-navy pb-3">
            <div className="flex items-center gap-3">
              <img
                src="/brand/aldak-logo.png"
                alt="ALDAK Tecnologia"
                className="h-12 w-auto shrink-0"
              />
              <div>
                <p className="text-[11px] font-bold uppercase tracking-widest text-aldak-navy">
                  ALDAK Tecnologia · Comunicação para missão crítica
                </p>
                <h1 className="text-lg font-black leading-tight text-aldak-navy">
                  FOLHA DE CAMPO — Coleta de Testes DL/UL (TETRA)
                </h1>
                <p className="text-[11px] text-gray-600">
                  Drive test: verificação prática da cobertura do sistema implantado (RSSI +
                  coordenadas GPS)
                </p>
              </div>
            </div>
            <div className="hidden shrink-0 text-right text-[10px] leading-relaxed text-gray-500 sm:block print:block">
              Documento operacional
              <br />
              v1 · TETRA DAMM
            </div>
          </div>

          {/* Identificação preenchível à mão */}
          <div className="mt-3 flex flex-wrap gap-x-6 gap-y-2 rounded-md bg-aldak-ice/60 px-3 py-2 print:bg-white print:ring-1 print:ring-gray-300">
            <FillLine label="Cliente" width="w-44" />
            <FillLine label="Projeto" width="w-36" />
            <FillLine label="Data" width="w-24" />
            <FillLine label="Coletor" width="w-36" />
            <FillLine label="Rádios (ISSI)" width="w-28" />
            <FillLine label="Estação(s)" width="w-32" />
          </div>

          {/* 1. Antes de sair */}
          <section className="mt-4">
            <SectionTitle n={1} title="Antes de sair para o campo" hint="marque ao concluir" />
            <ul className="grid gap-1.5 sm:grid-cols-2">
              <CheckItem>
                Aparelho (celular/notebook) carregado + bateria portátil.
              </CheckItem>
              <CheckItem>
                App instalado e testado — abra uma vez sem internet para conferir o modo offline.
              </CheckItem>
              <CheckItem>
                Estações-base e áreas cadastradas em <strong>Configurações</strong> (use o botão
                “+ Novo” se faltar alguma).
              </CheckItem>
              <CheckItem>
                Rádios (ISSI) e operadores cadastrados em <strong>Configurações</strong>.
              </CheckItem>
              <CheckItem>
                Nome do <strong>cliente</strong> preenchido — ele aparece no relatório final.
              </CheckItem>
              <CheckItem>
                GPS do aparelho ligado e permissão de localização concedida ao app.
              </CheckItem>
              <CheckItem>
                Salvar <strong>1 teste de exemplo</strong> e conferir no <strong>Mapa</strong> antes
                de sair.
              </CheckItem>
              <CheckItem>
                Alinhado com a operação: rotas permitidas, pontos críticos relatados pela equipe e
                EPI necessário.
              </CheckItem>
            </ul>
          </section>

          {/* 2. Em cada ponto */}
          <section className="mt-4">
            <SectionTitle n={2} title="Em cada ponto de coleta" hint="repita a mesma ordem sempre" />
            <ol className="grid gap-1.5">
              <Step n={1}>
                Posicione-se no ponto de coleta — local seguro, veículo parado ou ponto fixo a pé.
                Anote o nome do local (referência).
              </Step>
              <Step n={2}>
                No app, abra <strong>Novo Teste</strong> e confirme a <strong>Área</strong> e a{" "}
                <strong>Estação-base</strong> que o rádio está usando.
              </Step>
              <Step n={3}>
                Toque em <strong>“Capturar GPS”</strong> e espere a precisão ficar boa (ideal ±10 m
                ou menos). Sem coordenada, o ponto não entra no mapa.
              </Step>
              <Step n={4}>
                <strong>Downlink (torre → rádio):</strong> leia no visor do rádio o{" "}
                <strong>RSSI (dBm)</strong> e o <strong>BER (%)</strong> e digite no app. Se o teste
                de hoje é só de sinal, acompanhe o RSSI no modo <strong>Contínua (GPS)</strong>.
              </Step>
              <Step n={5}>
                Ouça a voz e marque o <strong>MOS</strong> (1 a 5): 4–5 = clara, 3 = com esforço,
                ≤ 2 = inaceitável.
              </Step>
              <Step n={6}>
                <strong>Uplink (rádio → torre):</strong> faça o teste combinado —{" "}
                <strong>PTT</strong> (fale e peça confirmação do grupo), <strong>SDS</strong>{" "}
                (mensagem cronometrada, anote o tempo de volta) ou{" "}
                <strong>Relatório da estação-base</strong>.
              </Step>
              <Step n={7}>
                Confira a avaliação colorida do app: 🟢 aprovado · 🟡 atenção · 🔴 crítico.
              </Step>
              <Step n={8}>
                Toque em <strong>“Salvar teste no dispositivo”</strong>. Só depois mova para o
                próximo ponto.
              </Step>
              <Step n={9}>
                Resultado vermelho ou número estranho? <strong>Repita a medição uma vez</strong>{" "}
                antes de registrar e escreva a observação (ex.: “interior de galpão”, “chuva forte”,
                “borda da cava”).
              </Step>
            </ol>
          </section>

          {/* 3. Regras de ouro */}
          <section className="mt-4">
            <SectionTitle n={3} title="Regras de ouro para uma coleta confiável" />
            <ul className="grid gap-1.5 text-[13px] leading-snug sm:grid-cols-2">
              <li>
                <strong>1.</strong> Sem GPS, sem teste — ponto sem coordenada não aparece no mapa do
                cliente.
              </li>
              <li>
                <strong>2.</strong> Vários pontos por área (mínimo sugerido: 5). Um único lugar não
                retrata a cobertura.
              </li>
              <li>
                <strong>3.</strong> Mesmo rádio e mesma sequência de passos em todos os pontos — é
                o que permite comparar.
              </li>
              <li>
                <strong>4.</strong> Inclua os lugares difíceis: interiores de edificação, porões,
                barrancos, borda da cava.
              </li>
              <li>
                <strong>5.</strong> Sempre o número do visor do rádio — nunca a impressão “de
                olho”.
              </li>
              <li>
                <strong>6.</strong> Anote o que explica a medição: chuva, portão fechado,
                maquinário ligado, horário do turno.
              </li>
            </ul>
          </section>

          {/* 4. Escala de sinal */}
          <section className="mt-4">
            <SectionTitle
              n={4}
              title="Escala de sinal (RSSI) — cores padronizadas"
              hint="limiares atuais do app"
            />
            <table className="w-full border-collapse text-[12px]">
              <thead>
                <tr className="bg-aldak-ice/70 text-left print:bg-gray-100">
                  <th className="w-8 border border-gray-300 px-2 py-1"></th>
                  <th className="border border-gray-300 px-2 py-1">Nível</th>
                  <th className="border border-gray-300 px-2 py-1 whitespace-nowrap">Faixa (dBm)</th>
                  <th className="border border-gray-300 px-2 py-1">O que significa na prática</th>
                </tr>
              </thead>
              <tbody>
                {levels.map((l) => (
                  <tr key={l.key}>
                    <td className="border border-gray-300 px-2 py-1 text-center">
                      <span
                        className="inline-block h-3 w-3 rounded-full border border-white shadow-sm"
                        style={{ backgroundColor: l.color }}
                        aria-hidden="true"
                      />
                    </td>
                    <td className="border border-gray-300 px-2 py-1 font-semibold">{l.name}</td>
                    <td className="border border-gray-300 px-2 py-1 font-mono whitespace-nowrap">
                      {l.range}
                    </td>
                    <td className="border border-gray-300 px-2 py-1">{l.meaning}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-1.5 text-[11px] leading-snug text-gray-600">
              Referência rápida: RSSI mais perto de zero = sinal mais forte. BER bom ≤ 1% (máx. 3%)
              · MOS bom ≥ 4 (mín. 3) · SDS ok ≤ 2000 ms (limite 5000 ms). O app avalia
              automaticamente e o pior indicador define o resultado do ponto.
            </p>
          </section>

          {/* 5. Fim do dia */}
          <section className="mt-4">
            <SectionTitle n={5} title="No fim do dia" />
            <ul className="grid gap-1.5">
              <CheckItem>
                Conferir o <strong>Histórico</strong> do dia (filtre por área e resultado).
              </CheckItem>
              <CheckItem>
                Exportar backup <strong>JSON</strong> (Configurações → Backup) e enviar para a
                equipe.
              </CheckItem>
              <CheckItem>
                Exportar <strong>CSV</strong> (Histórico) e <strong>KML</strong> (Mapa) — o KML abre
                no Google Earth com os pontos coloridos.
              </CheckItem>
              <CheckItem>
                Listar os pontos <strong>críticos</strong>: eles viram as recomendações da entrega
                ao cliente.
              </CheckItem>
            </ul>
          </section>

          {/* 6. Registro em papel */}
          <section className="mt-4">
            <SectionTitle
              n={6}
              title="Registro em papel (reserva)"
              hint="use se o aparelho falhar — depois digite no app"
            />
            <table className="w-full border-collapse text-[12px]">
              <thead>
                <tr className="bg-aldak-ice/70 text-left print:bg-gray-100">
                  <th className="w-10 border border-gray-300 px-2 py-1">Nº</th>
                  <th className="w-16 border border-gray-300 px-2 py-1">Hora</th>
                  <th className="border border-gray-300 px-2 py-1">Local / ponto de referência</th>
                  <th className="w-32 border border-gray-300 px-2 py-1">Área</th>
                  <th className="w-20 border border-gray-300 px-2 py-1">RSSI (dBm)</th>
                  <th className="w-24 border border-gray-300 px-2 py-1">A/V/C</th>
                </tr>
              </thead>
              <tbody>
                {Array.from({ length: 10 }).map((_, i) => (
                  <tr key={i}>
                    <td className="h-7 border border-gray-300 px-2 text-center text-gray-500">
                      {i + 1}
                    </td>
                    <td className="border border-gray-300 px-2"></td>
                    <td className="border border-gray-300 px-2"></td>
                    <td className="border border-gray-300 px-2"></td>
                    <td className="border border-gray-300 px-2"></td>
                    <td className="border border-gray-300 px-2"></td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-1 text-[10px] text-gray-500">
              A/V/C = Aprovado / Atenção / Crítico (conforme a avaliação do app ou a escala do
              item 4).
            </p>
          </section>

          {/* Rodapé */}
          <div className="mt-4 flex items-center justify-between gap-3 border-t-2 border-aldak-navy pt-2">
            <p className="text-[10px] font-semibold text-aldak-navy">
              {meta.companyName} — Nossas soluções protegem vidas.
            </p>
            <p className="text-[10px] text-gray-500">
              Assinatura do coletor: <span className="inline-block w-32 border-b border-gray-500">&nbsp;</span>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

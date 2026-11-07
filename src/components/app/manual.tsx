"use client";

// ---------------------------------------------------------------------------
// Manual do aplicativo — documentação completa embutida no app (mesmo padrão
// das ferramentas profissionais de drive test, que trazem o manual no menu).
// Linguagem acessível para técnicos de campo e supervisão, com navegação por
// seções, valores ao vivo (limiares, frequências) e atalhos que abrem a aba
// correspondente para praticar imediatamente.
// ---------------------------------------------------------------------------

import {
  ArrowUp,
  BookOpen,
  ClipboardList,
  Database,
  FileBarChart,
  Gauge,
  HelpCircle,
  LayoutDashboard,
  Map as MapIcon,
  Navigation,
  Radio,
  RadioTower,
  Settings2,
  Table as TableIcon,
  Wrench,
} from "lucide-react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useAppStore } from "@/lib/store";
import { TETRA_FREQ_PRESETS } from "@/lib/frequencies";
import { useSignalLevels } from "./signal-legend";
import { cn } from "@/lib/utils";

export type ManualTab = "painel" | "novo" | "mapa" | "historico" | "relatorio" | "config";

interface SectionDef {
  id: string;
  label: string;
  icon: typeof BookOpen;
}

const SECTIONS: SectionDef[] = [
  { id: "visao-geral", label: "Visão geral", icon: BookOpen },
  { id: "primeiros-passos", label: "Primeiros passos", icon: Navigation },
  { id: "fluxo", label: "Fluxo de trabalho", icon: ClipboardList },
  { id: "painel", label: "Painel", icon: LayoutDashboard },
  { id: "novo-teste", label: "Novo Teste", icon: RadioTower },
  { id: "coleta-continua", label: "Coleta contínua", icon: Navigation },
  { id: "folha-campo", label: "Folha de Campo", icon: ClipboardList },
  { id: "mapa", label: "Mapa de Cobertura", icon: MapIcon },
  { id: "historico", label: "Histórico", icon: TableIcon },
  { id: "relatorio", label: "Relatório", icon: FileBarChart },
  { id: "config", label: "Configurações", icon: Settings2 },
  { id: "frequencias", label: "Frequências TETRA", icon: Radio },
  { id: "criterios", label: "Critérios e limiares", icon: Gauge },
  { id: "dados", label: "Dados e backup", icon: Database },
  { id: "faq", label: "Perguntas frequentes", icon: HelpCircle },
  { id: "problemas", label: "Solução de problemas", icon: Wrench },
];

export function Manual({ onOpenTab }: { onOpenTab?: (tab: ManualTab) => void }) {
  const tests = useAppStore((s) => s.tests);
  const stations = useAppStore((s) => s.stations);
  const areas = useAppStore((s) => s.areas);
  const thresholds = useAppStore((s) => s.thresholds);
  const levels = useSignalLevels();

  const scrollTo = (id: string) => {
    document.getElementById(`sec-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div className="space-y-4">
      {/* ---------------------------------------------------------------- */}
      {/* Cabeçalho do manual */}
      {/* ---------------------------------------------------------------- */}
      <Card className="overflow-hidden border-0 bg-aldak-navy text-white dark:bg-card dark:text-foreground dark:ring-1 dark:ring-border">
        <CardContent className="p-6 sm:p-8">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-semibold tracking-wide dark:bg-aldak-deep">
              MANUAL DO APLICATIVO
            </span>
            <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-medium dark:bg-aldak-deep">
              Rev. 2026-11
            </span>
          </div>
          <h1 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">
            ALDAK Field Test — Manual completo
          </h1>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-white/80 dark:text-muted-foreground">
            Drive test TETRA (rede DAMM) para verificação de cobertura e qualidade da comunicação
            nas áreas operacionais da rede. Esta documentação cobre todos os
            recursos do aplicativo, passo a passo e em linguagem acessível — para a equipe de
            campo, para a supervisão e para apresentar o fluxo ao cliente.
          </p>
          <div className="mt-4 flex flex-wrap gap-2 text-xs">
            {[
              "Funciona sem internet",
              "Dados salvos no aparelho",
              "Instalável como aplicativo (PWA)",
              "Tema claro e modo black",
              `${stations.length} ERBs cadastradas`,
              `${areas.length} áreas operacionais`,
              `${tests.length} testes salvos neste aparelho`,
            ].map((c) => (
              <span
                key={c}
                className="rounded-full border border-white/20 bg-white/10 px-3 py-1 font-medium dark:border-border dark:bg-muted"
              >
                {c}
              </span>
            ))}
          </div>
          {onOpenTab && (
            <div className="mt-5 flex flex-wrap gap-2">
              <Button
                className="h-11 bg-white text-aldak-navy hover:bg-white/90 dark:bg-aldak-blue dark:text-white dark:hover:bg-aldak-deep"
                onClick={() => onOpenTab("novo")}
              >
                <RadioTower className="mr-2 h-4 w-4" />
                Começar pela coleta
              </Button>
              <Button
                variant="outline"
                className="h-11 border-white/30 bg-transparent text-white hover:bg-white/10 dark:border-border dark:text-foreground dark:hover:bg-muted"
                onClick={() => onOpenTab("mapa")}
              >
                <MapIcon className="mr-2 h-4 w-4" />
                Ver o mapa
              </Button>
              <Button
                variant="outline"
                className="h-11 border-white/30 bg-transparent text-white hover:bg-white/10 dark:border-border dark:text-foreground dark:hover:bg-muted"
                onClick={() => onOpenTab("config")}
              >
                <Settings2 className="mr-2 h-4 w-4" />
                Configurações
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* ---------------------------------------------------------------- */}
      {/* Navegação rápida por seções */}
      {/* ---------------------------------------------------------------- */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Índice do manual</CardTitle>
          <CardDescription>
            Toque em um tópico para ir direto à seção. No fim de cada bloco há atalhos para
            praticar no próprio app.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-1.5">
            {SECTIONS.map((s, i) => (
              <button
                key={s.id}
                onClick={() => scrollTo(s.id)}
                className="inline-flex items-center gap-1.5 rounded-full border bg-muted/40 px-3 py-1.5 text-xs font-medium transition-colors hover:bg-accent hover:text-accent-foreground"
                title={`Ir para ${s.label}`}
              >
                <span className="font-mono text-[10px] text-muted-foreground">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <s.icon className="h-3.5 w-3.5 text-aldak-blue" aria-hidden="true" />
                {s.label}
              </button>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* 1 — Visão geral */}
      <ManualSection id="visao-geral" n={1} title="Visão geral" icon={BookOpen}
        description="O que é o aplicativo, para quem foi feito e o que ele resolve.">
        <p>
          O <strong>ALDAK Field Test</strong> é o prancheta digital dos testes de cobertura da rede
          TETRA (estação rádio-base <strong>DAMM TetraFlex</strong>). Ele substitui o registro em
          papel e as planilhas soltas: a equipe de campo registra cada medição no celular ou
          notebook, o aplicativo avalia o resultado automaticamente e a supervisão acompanha tudo
          em painel, mapa e relatório.
        </p>
        <Bullets>
          <li>
            <strong>Coleta em ponto fixo</strong> — teste DL (sinal recebido), UL (retorno do
            rádio) ou DL + UL, com GPS e observações.
          </li>
          <li>
            <strong>Coleta contínua</strong> — walk/drive test: o GPS é registrado em intervalos
            regulares durante a rota.
          </li>
          <li>
            <strong>Avaliação automática</strong> — cada teste recebe Aprovado, Atenção ou Crítico
            conforme os limiares técnicos configurados.
          </li>
          <li>
            <strong>Mapa de cobertura</strong> — pontos georreferenciados junto às torres, com
            importação do KML da operação e exportação para o Google Earth.
          </li>
          <li>
            <strong>Histórico e Relatório</strong> — filtros, correção de lançamentos e documento
            final para o cliente (impressão/PDF, CSV e JSON).
          </li>
          <li>
            <strong>Offline de verdade</strong> — todos os dados ficam salvos no próprio aparelho;
            a coleta funciona mesmo sem sinal de internet (situação comum na mina).
          </li>
        </Bullets>
        <p>
          A linguagem foi pensada para todos os públicos: os termos técnicos (RSSI, BER, MOS)
          aparecem com explicação em texto simples, e as legendas de cores do Painel e do Mapa
          podem ser lidas por qualquer pessoa sem conhecimento de telecomunicações.
        </p>
      </ManualSection>

      {/* 2 — Primeiros passos */}
      <ManualSection id="primeiros-passos" n={2} title="Primeiros passos" icon={Navigation}
        description="Instalação, permissões e a primeira configuração em cinco minutos.">
        <Steps>
          <li>
            <strong>Instale o aplicativo.</strong> Abra o endereço do app no navegador e siga o
            passo a passo de instalação logo abaixo — há um roteiro para Android (Chrome),
            iPhone/iPad (Safari) e notebook (Chrome/Edge). Depois de instalado, ele abre pelo
            ícone como um programa comum e funciona offline.
          </li>
          <li>
            <strong>Permita o acesso à localização.</strong> Na primeira captura de GPS o
            navegador pede permissão — responda “Permitir” (idealmente “Permitir enquanto usa o
            app”). Sem essa permissão os testes não ficam georreferenciados.
          </li>
          <li>
            <strong>Conferir os cadastros.</strong> As {stations.length} ERBs da operação já
            vêm cadastradas (nome, coordenadas e localização). Em <em>Configurações</em>{" "}
            ajuste áreas operacionais, cadastre os rádios (ISSI) e os nomes da equipe.
          </li>
          <li>
            <strong>Aplique as frequências das torres.</strong> Em cada ERB, use os botões{" "}
            <em>BS421</em> ou <em>BS422</em> para gravar a banda ajustada (veja a seção{" "}
            <button className="font-semibold text-aldak-blue underline underline-offset-2"
              onClick={() => scrollTo("frequencias")}>Frequências TETRA</button>).
          </li>
          <li>
            <strong>Experimente com dados de exemplo.</strong> Em <em>Configurações → Backup →
            Carregar exemplo</em> você valida o Painel, o Mapa e o Relatório antes da coleta
            real. Depois use <em>Apagar apenas testes</em> para limpar.
          </li>
          <li>
            <strong>Escolha o tema.</strong> O botão de lua/sol no cabeçalho alterna entre tema
            claro e <strong>modo black</strong> — tons navy suaves, sem preto puro. O mapa de
            cobertura mantém sempre as cores originais da cartografia, em qualquer tema. A
            escolha fica memorizada no aparelho.
          </li>
        </Steps>

        <h4 className="mt-2 text-sm font-bold">Passo a passo de instalação nos dispositivos</h4>
        <p>
          O app é um <strong>PWA</strong> (aplicativo web progressivo): depois de instalado abre
          pelo ícone, em tela cheia, sem barra de navegador. A internet só é necessária na
          primeira abertura (para carregar o app) e nas atualizações — a coleta funciona offline.
          Cada aparelho usa <strong>o mesmo endereço do app</strong> fornecido pela ALDAK.
        </p>
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-lg border p-3">
            <p className="text-sm font-semibold">Celular Android (Chrome)</p>
            <ol className="mt-1.5 list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
              <li>Abra o endereço do app no Chrome;</li>
              <li>Toque no menu ⋮ (canto superior direito);</li>
              <li>
                Toque em “Instalar aplicativo” ou “Adicionar à tela inicial”;
              </li>
              <li>Confirme — o ícone ALDAK aparece junto dos outros apps.</li>
            </ol>
          </div>
          <div className="rounded-lg border p-3">
            <p className="text-sm font-semibold">iPhone / iPad (Safari)</p>
            <ol className="mt-1.5 list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
              <li>Abra o endereço do app no Safari;</li>
              <li>Toque no botão Compartilhar (quadrado com seta ↑);</li>
              <li>Role a lista e toque em “Adicionar à Tela de Início”;</li>
              <li>Toque em “Adicionar” — o ícone ALDAK aparece na tela inicial.</li>
            </ol>
          </div>
          <div className="rounded-lg border p-3">
            <p className="text-sm font-semibold">Notebook (Chrome / Edge)</p>
            <ol className="mt-1.5 list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
              <li>Abra o endereço do app;</li>
              <li>Clique no ícone ⊕ na barra de endereço;</li>
              <li>Ou menu ⋮ → “Instalar aplicativo” → Confirme;</li>
              <li>O app abre em janela própria, como um programa.</li>
            </ol>
          </div>
        </div>
        <p>
          <strong>Como saber se deu certo:</strong> o app abre pelo ícone, em tela cheia (sem
          barra de endereço), e em <em>Configurações → Instalação</em> aparece “Aplicativo
          instalado ✓”. Se a opção de instalar não aparecer, use o Chrome (Android), o Safari
          (iPhone) ou o Chrome/Edge (notebook) — esses navegadores suportam instalação.
        </p>
        <Tip>
          No celular, deixe o app instalado na tela inicial do aparelho de campo e o navegador
          usado para instalação como padrão. Os dados ficam vinculados a esse navegador — use
          sempre o ícone do aplicativo.
        </Tip>
      </ManualSection>

      {/* 3 — Fluxo de trabalho */}
      <ManualSection id="fluxo" n={3} title="Fluxo de trabalho (dia de campo)" icon={ClipboardList}
        description="Da preparação na base até a entrega do relatório — a rotina completa.">
        <div className="grid gap-3 sm:grid-cols-2">
          <FlowCard title="Antes de sair para o campo" tone="blue">
            <ul>
              <li>Conferir ERBs, áreas e rádios cadastrados;</li>
              <li>Aplicar as frequências (BS421/BS422) nas torres do dia;</li>
              <li>Imprimir a Folha de Campo (checklist do dia);</li>
              <li>Celular carregado e GPS habilitado.</li>
            </ul>
          </FlowCard>
          <FlowCard title="Durante a coleta" tone="amber">
            <ul>
              <li>Em cada ponto: teste <em>Individual</em> com GPS e observações;</li>
              <li>Em rotas longas: modo <em>Contínua</em> com intervalo de 10 s;</li>
              <li>Registrar sempre a área e a ERB mais próxima;</li>
              <li>Ponto ruim? Anotar a causa provável nas observações.</li>
            </ul>
          </FlowCard>
          <FlowCard title="Fim do turno" tone="green">
            <ul>
              <li>Revisar o Histórico do dia (filtros por área/resultado);</li>
              <li>Corrigir resultados que precisaram de validação manual;</li>
              <li>Exportar o <strong>backup JSON</strong> (Configurações → Backup);</li>
              <li>Enviar o backup para a base (e-mail/WhatsApp quando houver sinal).</li>
            </ul>
          </FlowCard>
          <FlowCard title="Na base / supervisão" tone="navy">
            <ul>
              <li>Importar backups dos aparelhos no computador da base;</li>
              <li>Conferir o Painel e o Mapa de Cobertura;</li>
              <li>Gerar o Relatório do cliente (período + área);</li>
              <li>Listar pontos críticos — eles viram as recomendações da entrega.</li>
            </ul>
          </FlowCard>
        </div>
        <Tip>
          Esse fluxo é o mesmo da <strong>Folha de Campo</strong> (seção 7) — o checklist
          impresso serve de reserva quando o aparelho fica sem bateria ou o GPS falha.
        </Tip>
      </ManualSection>

      {/* 4 — Painel */}
      <ManualSection id="painel" n={4} title="Painel — visão geral da operação" icon={LayoutDashboard}
        description="KPIs, gráficos e a situação por área, atualizados a cada teste salvo.">
        <Bullets>
          <li>
            <strong>Testes coletados</strong> — total de medições no aparelho (e quantas têm
            medição de downlink).
          </li>
          <li>
            <strong>Aprovação geral</strong> — percentual de testes Aprovados sobre o total.
          </li>
          <li>
            <strong>Cobertura operacional DL</strong> — percentual das medições DL com RSSI ≥
            {" "}{thresholds.rssiMin} dBm (o mínimo operacional configurado).
          </li>
          <li>
            <strong>RSSI DL médio</strong> — nível médio de sinal recebido, em dBm.
          </li>
          <li>
            <strong>Pontos de atenção</strong> — soma de Atenção + Crítico; é a fila de trabalho
            da equipe de RF.
          </li>
        </Bullets>
        <p>
          Os gráficos mostram: <strong>margem de cobertura por área</strong> (RSSI médio menos o
          mínimo operacional — barras verdes têm folga, amarelas estão no limite, vermelhas estão
          abaixo), <strong>distribuição de resultados</strong> e{" "}
          <strong>aprovação por estação-base</strong>. A tabela “Situação por área operacional”
          resume média de RSSI, aprovação e classificação em linguagem simples (Cobertura boa /
          regular / deficiente). Embaixo ficam os últimos testes registrados e a legenda de
          níveis de sinal.
        </p>
        <SectionCta label="Abrir o Painel" tab="painel" onOpenTab={onOpenTab} />
      </ManualSection>

      {/* 5 — Novo Teste (individual) */}
      <ManualSection id="novo-teste" n={5} title="Novo Teste — Individual (ponto fixo)" icon={RadioTower}
        description="O registro completo de um ponto: identificação, downlink, uplink e observações.">
        <p>
          Na aba <strong>Novo Teste</strong> existem dois modos: <em>Individual (ponto)</em> e{" "}
          <em>Contínua (GPS)</em>. O individual é usado nos pontos de medição planejados —
          portaria, rampas, oficinas, pátios — e registra tudo em uma tela só.
        </p>

        <h4 className="mt-2 text-sm font-bold">1. Identificação do teste</h4>
        <FieldTable
          head={["Campo", "O que preencher"]}
          rows={[
            ["Tipo de teste", "DL — só o sinal recebido · UL — só o retorno do rádio · DL + UL — completo (padrão)"],
            ["Área operacional", "Onde o ponto está (Pítores, Planta, Pátio…). O botão ＋ cria uma área nova na hora."],
            ["Estação-base", "ERB servindo o ponto. Se a torre tiver frequência gravada, ela aparece embaixo do campo."],
            ["ISSI do rádio", "Número do terminal usado na medição (cadastro automático ao salvar)."],
            ["Operador", "Seu nome — fica memorizado para os próximos testes."],
            ["Posição GPS", "Botão “Capturar GPS”: grava latitude/longitude do aparelho com precisão (±m). Sem GPS no aparelho ou em área coberta? Use o botão de lápis para digitar as coordenadas. Obrigatório para aparecer no mapa."],
          ]}
        />

        <h4 className="mt-4 text-sm font-bold">2. Downlink — sinal recebido pelo rádio</h4>
        <p>
          Meça com o terminal TETRA no modo de teste e copie os valores para o app. Cada campo
          mostra uma <strong>etiqueta colorida ao vivo</strong> com a avaliação:
        </p>
        <FieldTable
          head={["Campo", "Como medir", "Avaliação automática"]}
          rows={[
            ["RSSI (dBm)", "Slider de -110 a -40 — leia no modo de teste do rádio. Referência TETRA: sensibilidade ≈ -103 dBm.", `Excelente ≥ ${thresholds.rssiExcellent} · Bom ≥ ${thresholds.rssiGood} · Regular ≥ ${thresholds.rssiMin} · abaixo: crítico/sem cobertura`],
            ["BER (%)", "Taxa de erro de bits informada pelo terminal (classe aplicada).", `Bom ≤ ${thresholds.berGood}% · Regular ≤ ${thresholds.berMax}%`],
            ["Áudio (MOS 1–5)", "Nota subjetiva da voz ouvida no rádio (5 = perfeita).", `Bom ≥ ${thresholds.mosGood} · Regular ≥ ${thresholds.mosMin}`],
            ["Estabelecimento (s)", "Tempo para completar a chamada, quando medido.", "Informativo"],
          ]}
        />

        <h4 className="mt-4 text-sm font-bold">3. Uplink — retorno do rádio para a estação</h4>
        <p>
          O uplink não pode ser lido direto no rádio, então o app oferece três métodos de
          verificação:
        </p>
        <FieldTable
          head={["Método", "Procedimento em campo", "Campo registrado"]}
          rows={[
            ["Chamada PTT", "Faça uma chamada em grupo e confirme se o áudio chegou na outra ponta.", "Sucesso (sim/não)"],
            ["SDS round-trip", "Envie uma mensagem SDS e cronometre a resposta (ping-pong).", "Sucesso + latência (ms)"],
            ["Relatório da BS", "Peça na central DAMM o RSSI de uplink reportado pela estação.", "RSSI UL (dBm)"],
          ]}
        />
        <p>
          Com os dados preenchidos, o bloco <strong>4. Observações e avaliação</strong> mostra as
          etiquetas de qualidade DL e UL e o <strong>resultado automático</strong> (o pior
          indicador vence). Escreva as observações do ponto — sombras de sinal, condições do
          terreno — e toque em <em>Salvar teste no dispositivo</em>. O app volta ao zero para o
          próximo ponto em segundos.
        </p>
        <SectionCta label="Fazer um teste agora" tab="novo" onOpenTab={onOpenTab} />
      </ManualSection>

      {/* 6 — Coleta contínua */}
      <ManualSection id="coleta-continua" n={6} title="Novo Teste — Coleta contínua (walk/drive test)" icon={Navigation}
        description="Gravação automática da rota: o GPS marca os pontos, você acompanha o RSSI.">
        <p>
          Use a coleta contínua para percorrer <strong>rotas longas</strong> — perimetral, vias de
          acesso, trechos entre pits — sem parar em cada ponto. O aparelho captura o GPS no
          intervalo escolhido enquanto você ajusta o slider de RSSI conforme a leitura no rádio.
        </p>
        <Steps>
          <li>Selecione <strong>Área, Estação-base e ISSI</strong> — valem para toda a rota;</li>
          <li>Escolha o <strong>intervalo de captura</strong> (5 a 60 segundos; 10 s é o padrão equilibrado);</li>
          <li>Toque em <strong>Iniciar gravação</strong> — o primeiro ponto é capturado na hora;</li>
          <li>Desloque-se pela rota e <strong>acompanhe o RSSI no rádio</strong>, ajustando o slider conforme muda o nível;</li>
          <li>Toque em <strong>Parar gravação</strong> ao terminar. Revise a lista de pontos e o resumo estimado (aprovado/atenção/crítico);</li>
          <li>Toque em <strong>Salvar N testes</strong> para gravar tudo no histórico — ou <em>Descartar</em> para começar de novo.</li>
        </Steps>
        <Bullets>
          <li>Cada ponto salvo vira um teste <strong>DL georreferenciado</strong> com nota “Coleta contínua — ponto automático”.</li>
          <li>O painel de status ao vivo mostra o ponto de GPS mais recente (coordenadas e precisão) e alerta se a permissão de localização for negada.</li>
          <li>Se a rota tiver trechos lentos (fila, pátio), prefira intervalos maiores para não gerar pontos repetidos.</li>
          <li>A coleta para se você trocar de aba — retome com <em>Continuar rota</em>.</li>
          <li>
            A coleta contínua depende do GPS do aparelho. Em aparelhos sem GPS (ex.: notebook
            comum) ou em áreas cobertas, use o modo <strong>Individual</strong> com as
            coordenadas digitadas manualmente (botão de lápis).
          </li>
        </Bullets>
        <SectionCta label="Abrir a coleta contínua" tab="novo" onOpenTab={onOpenTab} />
      </ManualSection>

      {/* 7 — Folha de Campo */}
      <ManualSection id="folha-campo" n={7} title="Folha de Campo — checklist impresso" icon={ClipboardList}
        description="O passo a passo da coleta em papel: reserva quando o aparelho falha e guia para a equipe nova.">
        <p>
          A <strong>Folha de Campo</strong> é um documento impresso com a ordem certa de trabalho
          na coleta. Ela é aberta pela aba <strong>Novo Teste</strong>, no quadro azul do topo
          (botão <em>Abrir folha de campo</em>), e imprime em uma folha A4.
        </p>
        <FieldTable
          head={["Seção da folha", "Conteúdo"]}
          rows={[
            ["1. Antes de sair para o campo", "Checklist de preparação: conferir cadastros, aplicar frequências, carregar o aparelho e habilitar o GPS."],
            ["2. Em cada ponto de coleta", "A ordem fixa dos passos: identificar área e ERB, capturar GPS, medir DL, verificar UL, anotar observações e salvar."],
            ["3. Regras de ouro", "Práticas que garantem uma coleta confiável (mesma ordem em todos os pontos, nunca medir em movimento rápido, anotar anomalias)."],
            ["4. Escala de sinal (RSSI)", "As cores padronizadas do app — Excelente, Bom, Regular, Ruim e Sem cobertura — com as faixas em dBm do momento."],
            ["5. No fim do dia", "Revisar o Histórico, corrigir pendências e exportar o backup JSON antes de deixar o ponto de coleta."],
            ["Registro em papel (reserva)", "Tabela em branco para anotar manualmente ponto, hora, RSSI e observação — útil se a bateria acabar ou o GPS falhar. Os dados são digitados no app depois."],
          ]}
        />
        <p>
          Para imprimir, abra a folha e use o comando de impressão do navegador (Ctrl+P ou o menu
          do navegador → <em>Imprimir</em>). A folha já sai limpa: a marca d'água, o cabeçalho e a
          navegação não entram na impressão. Se o conteúdo sair cortado, ajuste a orientação do
          papel na janela de impressão.
        </p>
        <Tip>
          Imprima algumas folhas e deixe na pasta do veículo. Em campanhas longas, é comum o
          aparelho de campo descarregar antes do fim da rota — o papel garante que nenhum ponto
          seja perdido.
        </Tip>
        <SectionCta label="Abrir a aba de coleta" tab="novo" onOpenTab={onOpenTab} />
      </ManualSection>

      {/* 8 — Mapa de Cobertura */}
      <ManualSection id="mapa" n={8} title="Mapa de Cobertura — analisar no terreno" icon={MapIcon}
        description="Pontos de teste sobre o mapa, torres das ERBs e o KML da operação em camadas separadas.">
        <p>
          O mapa mostra cada teste com GPS como um ponto colorido pelo resultado (verde Aprovado,
          amarelo Atenção, vermelho Crítico). Junto deles aparecem as{" "}
          <strong>{stations.length} ERBs cadastradas</strong> como ícones de torre — toque em uma
          torre para ver o nome, as coordenadas e a banda de frequência gravada. Testes{" "}
          <strong>sem GPS não aparecem no mapa</strong> — nesses casos, colete o ponto novamente
          em <em>Novo Teste</em> com a posição capturada.
        </p>
        <h4 className="mt-1 text-sm font-bold">Filtros</h4>
        <p>
          Três seletores restringem o que aparece no mapa: <strong>Área</strong> (só os pontos da
          área escolhida), <strong>Resultado</strong> (Aprovado, Atenção ou Crítico) e{" "}
          <strong>Tipo</strong> (DL, UL ou DL + UL). Abaixo do mapa, a legenda mostra a
          quantidade de pontos em cada cor depois dos filtros.
        </p>
        <h4 className="mt-1 text-sm font-bold">Camadas</h4>
        <Bullets>
          <li>
            <strong>ERBs (N)</strong> — liga/desliga a camada de torres. Clique em uma torre para
            ver o popup com nome e frequências (RX/TX) quando aplicadas.
          </li>
          <li>
            <strong>Importar KML (áreas/rotas do site)</strong> — carrega o KML da operação com
            polígonos, rotas e pontos de interesse do site do cliente. As feições recebem cores
            automáticas e o checkbox <em>Mostrar camada</em> liga/desliga a sobreposição;{" "}
            <em>Remover KML</em> descarrega o arquivo. O KML fica carregado{" "}
            <strong>nesta sessão</strong> (não ocupa espaço no aparelho).
          </li>
          <li>
            <strong>Exportar testes em KML</strong> — gera um arquivo com os pontos filtrados e as
            torres, pronto para abrir no <strong>Google Earth</strong> e apresentar ao cliente.
          </li>
          <li>
            <strong>Ajustar zoom</strong> — reenquadra o mapa nos dados (pontos + KML, ou a rede
            de ERBs quando não há dados).
          </li>
        </Bullets>
        <p>
          A base cartográfica é do <strong>OpenStreetMap</strong>, sempre com as cores originais
          da cartografia — o tema do aplicativo (claro ou <strong>modo black</strong>) não altera
          o mapa, mantendo pontos, torres e legendas idênticos nos dois modos.
        </p>
        <SectionCta label="Abrir o mapa" tab="mapa" onOpenTab={onOpenTab} />
      </ManualSection>

      {/* 9 — Histórico */}
      <ManualSection id="historico" n={9} title="Histórico — todos os testes do aparelho" icon={TableIcon}
        description="Tabela completa com filtros, busca, correção de lançamentos e exportação em CSV.">
        <p>
          O Histórico lista cada teste salvo, do mais recente para o mais antigo, com data/hora,
          área, estação-base, tipo (DL, UL ou DL + UL), ISSI do rádio, operador, RSSI medido,
          resultado e observações. É a fonte de conferência do fim do turno e o ponto de partida
          para as correções antes do relatório.
        </p>
        <h4 className="mt-1 text-sm font-bold">Filtros e busca</h4>
        <Bullets>
          <li><strong>Área, Estação, Resultado e Tipo</strong> — combina qualquer um deles;</li>
          <li>
            <strong>Busca de texto</strong> — procura por ISSI, nome de área ou trecho das
            observações (ex.: buscar “sombra” lista todos os pontos com sombra anotada);
          </li>
          <li>
            os filtros combinam entre si e valem também para a <strong>exportação CSV</strong> —
            filtre primeiro, depois exporte.
          </li>
        </Bullets>
        <h4 className="mt-1 text-sm font-bold">Corrigir um lançamento</h4>
        <p>
          Toque no ícone de lápis da linha para abrir <em>Editar teste</em>. Ali é possível
          ajustar o <strong>resultado (validação manual)</strong> — quando a equipe decide que o
          ponto precisa de outra classificação, documentada em observação — e revisar as{" "}
          <strong>observações</strong>. A edição não altera as medidas originais (RSSI, BER, MOS):
          elas continuam registradas como foram coletadas. Para excluir um teste por engano, use
          o ícone de lixeira — o app pede confirmação antes.
        </p>
        <h4 className="mt-1 text-sm font-bold">Exportar CSV</h4>
        <p>
          O botão <strong>Exportar CSV</strong> gera um arquivo que abre direto no Excel (valores
          separados por ponto e vírgula, acentos preservados). O arquivo respeita os filtros
          ativos e inclui todas as medições DL/UL de cada teste — é o formato pedido pela
          engenharia para análise externa.
        </p>
        <SectionCta label="Abrir o Histórico" tab="historico" onOpenTab={onOpenTab} />
      </ManualSection>

      {/* 10 — Relatório */}
      <ManualSection id="relatorio" n={10} title="Relatório — a entrega para o cliente" icon={FileBarChart}
        description="Documento do cliente com resumo, cobertura por área e pontos críticos; imprime em PDF ou exporta em CSV/JSON.">
        <p>
          A aba <strong>Relatório</strong> monta o documento final da campanha. No topo ficam os
          filtros e as identificações que aparecem no cabeçalho do documento:{" "}
          <strong>Empresa e Projeto</strong> (Configurações), <strong>Cliente</strong> (nome do
          contratante final) e o <strong>período</strong> de <em>De</em>/<em>Até</em> com a{" "}
          <strong>Área</strong>. O relatório abaixo é reconstruído a cada mudança de filtro.
        </p>
        <FieldTable
          head={["Seção do documento", "O que traz"]}
          rows={[
            ["Cabeçalho", "Empresa, projeto, tipo de ensaio (drive test DL/UL — rede TETRA DAMM), cliente, período e data de emissão."],
            ["1. Resumo executivo", "KPIs do período: testes coletados, aprovação geral, cobertura operacional DL e pontos de atenção."],
            ["2. Cobertura por área operacional", "Situação de cada área com média de RSSI, aprovação e classificação em linguagem simples (boa / regular / deficiente)."],
            ["3. Pontos com menor nível de sinal", "Os piores pontos do período (menores RSSI) — são eles que viram as recomendações técnicas."],
            ["4. Como interpretar os níveis de sinal", "A legenda completa das faixas de RSSI, para o cliente entender as cores sem conhecimento de RF."],
            ["5. Rastreabilidade das medições", "Evidências de confiabilidade: quantos pontos foram georreferenciados pelo GPS do aparelho (com precisão média em metros), quantos usaram coordenada digitada, operadores e ISSIs envolvidos, e a declaração de que simulações/treino ficam fora do documento."],
          ]}
        />
        <h4 className="mt-1 text-sm font-bold">Três formas de entregar</h4>
        <Bullets>
          <li>
            <strong>Imprimir / Salvar PDF</strong> — abre a impressão do navegador; escolha{" "}
            <em>Salvar como PDF</em> para gerar o arquivo. O documento sai com cabeçalho
            institucional e sem a interface do app.
          </li>
          <li>
            <strong>CSV</strong> — a planilha dos testes do período (mesmo formato do Histórico),
            para anexar na análise técnica.
          </li>
          <li>
            <strong>JSON completo</strong> — todos os dados estruturados do período (testes,
            resumo e configurações), para arquivar ou reaproveitar em outra ferramenta.
          </li>
        </Bullets>
        <Tip>
          Antes de gerar a entrega para o cliente, revise o Histórico do período: os resultados
          corrigidos manualmente entram no relatório com a nova classificação, e as observações
          escritas em campo viram a base das recomendações. Testes marcados como{" "}
          <strong>simulação (treino)</strong> saem automaticamente do relatório, do painel e do
          mapa — só entram se você ativar o interruptor “Incluir simulações (treino)”.
        </Tip>
        <SectionCta label="Abrir o Relatório" tab="relatorio" onOpenTab={onOpenTab} />
      </ManualSection>

      {/* 11 — Configurações */}
      <ManualSection id="config" n={11} title="Configurações — cadastros, limiares e instalação" icon={Settings2}
        description="Sete blocos: Estações, Áreas, Rádios, Limiares, Backup, Segurança e Instalação.">
        <FieldTable
          head={["Bloco", "O que fazer nele"]}
          rows={[
            [
              "Estações",
              "Cadastro das ERBs: nome (ex.: ERB-01), portadora em MHz, coordenadas (Latitude/Longitude) e banda RX/TX. Os botões BS421 e BS422 aplicam a banda de cada equipamento com um toque. Estação com coordenada aparece como torre no mapa.",
            ],
            [
              "Áreas",
              "Áreas operacionais da mina (ex.: Pítores, Planta, Pátio, Mina Sul — Rampas). Criadas com ＋ e excluídas na lixeira; aparecem nos filtros do Painel, Mapa, Histórico e Relatório.",
            ],
            [
              "Rádios (ISSI)",
              "Terminais usados na medição: número ISSI e modelo. Também são cadastrados automaticamente quando um ISSI novo é salvo em um teste.",
            ],
            [
              "Limiares",
              "Os valores técnicos que definem Excelente/Bom/Regular/Crítico (RSSI, BER, MOS, latência SDS) e o mínimo operacional de cobertura. Com o botão Restaurar padrão, volta aos valores de referência.",
            ],
            [
              "Backup",
              "Exportar/Importar o JSON completo, backup protegido por senha (AES-256), carregar dados de exemplo e apagar testes (veja a seção 14).",
            ],
            [
              "Segurança",
              "Bloqueio por PIN (troca de PIN e retorno ao PIN de fábrica), bloqueio automático em segundo plano (1/5/15 min) e privacidade dos operadores (LGPD): mascarar nomes nas exportações.",
            ],
            [
              "Instalação",
              "Guia para instalar o app no celular ou notebook (PWA) por plataforma: Android/Chrome, iPhone/Safari ou desktop.",
            ],
          ]}
        />
        <p>
          No início da tela ficam os dados institucionais usados no cabeçalho do relatório:{" "}
          <strong>Empresa</strong> e <strong>Projeto</strong>. O nome do cliente final é
          preenchido na própria aba Relatório.
        </p>
        <SectionCta label="Abrir as Configurações" tab="config" onOpenTab={onOpenTab} />
      </ManualSection>

      {/* 12 — Frequências TETRA */}
      <ManualSection id="frequencias" n={12} title="Frequências TETRA — banda 380–400 MHz" icon={Radio}
        description="As bandas dos equipamentos DAMM da rede e como aplicá-las em cada ERB.">
        <p>
          A rede TETRA da operação opera na banda <strong>380–400 MHz</strong>, com separação
          duplex de <strong>10 MHz</strong> entre a portadora de downlink (TX da ERB, recebida
          pelo rádio) e a de uplink (RX da ERB, transmitida pelo rádio). Nas etiquetas das
          estações rádio-base <strong>DAMM</strong> da mina foram identificadas duas bandas
          ajustadas, conforme o modelo do equipamento:
        </p>
        <FieldTable
          head={["Equipamento", "RX da ERB (uplink)", "TX da ERB (downlink)"]}
          rows={TETRA_FREQ_PRESETS.map((p) => [p.equipment, p.freqRx, p.freqTx])}
        />
        <h4 className="mt-1 text-sm font-bold">Como aplicar em uma ERB</h4>
        <Steps>
          <li>
            Abra <em>Configurações → Estações</em> e localize a torre do dia (use a busca pelo
            nome, ex.: ERB-01);
          </li>
          <li>
            Toque no botão <strong>BS421</strong> ou <strong>BS422</strong> conforme o equipamento
            daquela estação — o app grava a banda completa (RX + TX) na ERB;
          </li>
          <li>
            Se a etiqueta mostrar a portadora central, digite o valor em{" "}
            <strong>Portadora MHz</strong> (ex.: 392,5) — ela aparece embaixo do campo
            Estação-base no formulário e no popup do mapa;
          </li>
          <li>
            Pronto: os campos salvam <strong>automaticamente ao sair do campo</strong> (toque fora
            ou use Tab). O valor fica no aparelho e vai junto no backup JSON.
          </li>
        </Steps>
        <Tip>
          Os testes salvos ficam vinculados à ERB na hora da coleta: se a frequência for aplicada
          depois, os testes antigos não mudam. Aplique as bandas antes de começar a campanha do
          dia (passo 2 da Folha de Campo).
        </Tip>
      </ManualSection>

      {/* 13 — Critérios e limiares */}
      <ManualSection id="criterios" n={13} title="Critérios e limiares — como o app avalia" icon={Gauge}
        description="A régua técnica de cada indicador e a regra que define o resultado final do teste.">
        <p>
          Cada medição recebe uma classificação automática comparando o valor medido com os{" "}
          <strong>limiares</strong> configurados (referência: manual DAMM TetraFlex 8.10 —
          sensibilidade típica de um rádio TETRA ≈ <strong>-103 dBm</strong>). A escala de RSSI
          atual deste aparelho:
        </p>
        <div className="overflow-hidden rounded-lg border">
          <table className="w-full text-sm">
            <thead className="bg-muted/60">
              <tr>
                <th className="p-2 text-left font-medium">Nível</th>
                <th className="p-2 text-left font-medium">Faixa de RSSI</th>
                <th className="p-2 text-left font-medium">Significado na prática</th>
              </tr>
            </thead>
            <tbody>
              {levels.map((l) => (
                <tr key={l.key} className="border-t">
                  <td className="p-2 align-top font-medium">
                    <span className="mr-2 inline-block h-3 w-3 rounded-full border-2 border-white shadow-sm align-middle"
                      style={{ backgroundColor: l.color }} aria-hidden="true" />
                    {l.name}
                  </td>
                  <td className="p-2 align-top font-mono text-xs">{l.range}</td>
                  <td className="p-2 align-top">{l.meaning}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <h4 className="mt-2 text-sm font-bold">Outros indicadores (padrão de fábrica)</h4>
        <FieldTable
          head={["Indicador", "Bom", "Regular", "Crítico"]}
          rows={[
            ["BER (erros de bits, DL)", `≤ ${thresholds.berGood}%`, `até ${thresholds.berMax}%`, `> ${thresholds.berMax}%`],
            ["Áudio MOS (1–5, DL)", `≥ ${thresholds.mosGood}`, `≥ ${thresholds.mosMin}`, `< ${thresholds.mosMin}`],
            ["Latência SDS round-trip (UL)", `≤ ${thresholds.sdsLatencyGoodMs} ms`, `até ${thresholds.sdsLatencyMaxMs} ms`, `> ${thresholds.sdsLatencyMaxMs} ms`],
            ["Uplink por chamada PTT", "Sucesso", "—", "Falha"],
          ]}
        />
        <h4 className="mt-2 text-sm font-bold">A regra do resultado final</h4>
        <p>
          O resultado do teste é <strong>definido pelo pior indicador medido</strong>: se o RSSI
          está ótimo mas o áudio (MOS) é ruim, o teste fica Crítico. Isso garante que um ponto
          aprovado realmente comunica bem, não apenas que o sinal chega. Um teste sem nenhuma
          medição válida fica como <strong>Atenção</strong> até ser completado. Os limiares podem
          ser ajustados por contrato em <em>Configurações → Limiares</em> — o Painel, o Mapa, o
          Histórico e o Relatório passam a usar a nova régua imediatamente.
        </p>
      </ManualSection>

      {/* 14 — Dados e backup */}
      <ManualSection id="dados" n={14} title="Dados e backup — nada se perde" icon={Database}
        description="Onde os dados ficam, a rotina recomendada e como trocar de aparelho sem perder histórico.">
        <p>
          Todos os dados — testes, cadastros, limiares e identificações — ficam salvos{" "}
          <strong>no próprio aparelho</strong> (armazenamento local do navegador). Por isso o app
          funciona sem internet; em contrapartida, a cópia de segurança é responsabilidade da
          equipe. A rotina completa é simples:
        </p>
        <Steps>
          <li>
            <strong>No fim de cada turno</strong>, exporte o backup: <em>Configurações → Backup →
            Exportar</em>. O arquivo <code className="rounded bg-muted px-1 font-mono text-xs">backup-aldak-fieldtest-AAAA-MM-DD.json</code>{" "}
            vai para a pasta de downloads;
          </li>
          <li>
            <strong>Envie o arquivo para a base</strong> (e-mail ou WhatsApp quando houver sinal)
            ou copie para o computador da supervisão;
          </li>
          <li>
            <strong>Na base</strong>, importe os backups dos aparelhos: <em>Configurações →
            Backup → Importar</em> — o computador da base passa a concentrar toda a operação;
          </li>
          <li>
            <strong>Para trocar de aparelho</strong>, importe o backup mais recente no celular
            novo antes da próxima campanha.
          </li>
        </Steps>
        <h4 className="mt-1 text-sm font-bold">Os quatro arquivos que o app produz</h4>
        <FieldTable
          head={["Arquivo", "Onde gera", "Para que serve"]}
          rows={[
            ["Backup JSON", "Configurações → Backup", "Cópia completa (tudo). Restaura o app em qualquer aparelho."],
            ["CSV de testes", "Histórico → Exportar CSV", "Planilha para Excel/análise externa (respeita os filtros)."],
            ["CSV do relatório", "Relatório → CSV", "Planilha do período selecionado."],
            ["KML de testes", "Mapa → Exportar testes em KML", "Visualizar pontos e torres no Google Earth."],
          ]}
        />
        <p>
          <strong>Importante:</strong> os dados ficam vinculados ao navegador em que o app foi
          instalado. Limpar os dados do navegador, usar modo privado ou abrir por outro navegador
          pode deixar o aparelho “vazio” — nesse caso, importe o backup mais recente. Para
          treinar a equipe sem sujar a base real, use <em>Backup → Carregar exemplo</em> e depois{" "}
          <em>Apagar apenas testes</em>.
        </p>
        <SectionCta label="Abrir o Backup" tab="config" onOpenTab={onOpenTab} />
      </ManualSection>

      {/* 15 — FAQ */}
      <ManualSection id="faq" n={15} title="Perguntas frequentes" icon={HelpCircle}
        description="As dúvidas mais comuns da equipe de campo e da supervisão.">
        <Bullets>
          <li>
            <strong>Precisa de internet para coletar?</strong> Não. A coleta, os cálculos e o
            armazenamento são 100% locais. Internet só ajuda a baixar o mapa base do
            OpenStreetMap — sem ela o mapa mostra fundo vazio, mas os pontos continuam
            funcionando.
          </li>
          <li>
            <strong>O resultado do teste é automático?</strong> Sim. O app compara cada medição
            com os limiares e o pior indicador define o resultado. A supervisão pode revisar e
            reclassificar no Histórico (validação manual).
          </li>
          <li>
            <strong>Preciso digitar o ISSI todo teste?</strong> Não — o campo memoriza o último
            ISSI usado, e rádios novos são cadastrados automaticamente ao salvar.
          </li>
          <li>
            <strong>Quantos testes o aparelho guarda?</strong> Milhares — cada teste ocupa pouco
            espaço. O limite prático é o armazenamento do navegador; o backup JSON diário evita
            qualquer risco.
          </li>
          <li>
            <strong>Troquei de celular. E meus testes?</strong> Exporte o backup no aparelho
            antigo e importe no novo (seção 14). Nada é perdido.
          </li>
          <li>
            <strong>A impressão sai com a marca d'água?</strong> Não. Fundo, cabeçalho e menus
            não entram na impressão — sai apenas o conteúdo do documento (Folha de Campo ou
            Relatório).
          </li>
          <li>
            <strong>O modo black é preto puro?</strong> Não. O modo escuro usa superfícies em
            grafite neutro com acentos em azul aço da ALDAK — sem o tom azulado pesado. O mapa
            fica sempre com a cartografia original (cores normais), independentemente do tema.
          </li>
          <li>
            <strong>O que o PIN protege e como troco?</strong> O PIN evita que curiosos abram o
            app no aparelho de campo e vejam os dados da campanha — a tela de bloqueio cobre tudo
            sempre que o app é aberto, quando você toca no ícone de cadeado no topo, ou depois de
            o app ficar de segundo plano pelo tempo configurado. Troque o número em
            <em> Configurações → Segurança → PIN atual + Novo PIN</em> (4 a 8 dígitos).
          </li>
          <li>
            <strong>Esqueci o PIN — e agora?</strong> O PIN fica salvo apenas como hash; o app
            não consegue mostrar o número. Com o PIN atual em mãos, use “Restaurar PIN de
            fábrica” em Configurações → Segurança. Se ninguém da equipe souber o número, o
            último recurso é apagar os dados do navegador — o app volta ao PIN de fábrica,
            <strong> porém os testes coletados são perdidos</strong>: exporte o backup antes se
            ainda houver acesso a uma sessão aberta.
          </li>
          <li>
            <strong>Quem pode ver os dados coletados?</strong> Só quem tem o aparelho em mãos —
            nada é enviado a servidores, não há cadastro nem telemetria. Ao exportar, ative
            “Mascarar nomes dos operadores” (Configurações → Segurança, e o interruptor na aba
            Relatório) para que os CSVs e o PDF mostrem nomes abreviados (ex.: “João S.”), em
            linha com a LGPD.
          </li>
          <li>
            <strong>Por que exportar o backup com senha?</strong> O backup protegido (aba
            Backup) cifra o arquivo com PBKDF2 + AES-256 — se o arquivo vazar por WhatsApp,
            e-mail ou pen drive, ninguém lê sem a senha. A senha não é salva em lugar nenhum:
            guarde-a com a supervisão, pois não existe recuperação.
          </li>
          <li>
            <strong>Dá para apresentar ao cliente direto do app?</strong> Sim: o Relatório
            imprime/Salva como PDF, o Mapa exporta KML para o Google Earth e o Painel serve de
            tela ao vivo na reunião.
          </li>
          <li>
            <strong>O rádio precisa de GPS?</strong> Não. As coordenadas vêm do GPS do aparelho
            que roda o app (celular/tablet), não do rádio TETRA. Rádios sem GPS não afetam a
            coleta — eles só fornecem o ISSI (identificação) e as leituras digitadas. Se nem o
            aparelho tiver GPS, use o botão de lápis ao lado de "Capturar GPS" para digitar as
            coordenadas do ponto.
          </li>
          <li>
            <strong>Posso simular um teste para treinar, sem rádio e fora da mina?</strong> Sim.
            O app nunca se conecta ao rádio — tudo é digitado. Crie uma área "Simulação",
            escolha qualquer estação, digite um ISSI qualquer e valores plausíveis de RSSI/BER/
            MOS. Para ver o ponto no mapa, digite as coordenadas manualmente
            (lápis ao lado de Capturar GPS). Ative o interruptor <strong>"Teste de simulação
            (treino)"</strong> no fim do formulário: o teste fica marcado como “Treino” no
            Histórico e não entra no painel, no mapa nem no relatório do cliente.
          </li>
          <li>
            <strong>Como garanto ao cliente que os testes são reais?</strong> O app registra, em
            cada medição: data/hora, operador, ISSI do rádio, coordenadas com precisão (±m) e a
            <strong> origem do posicionamento</strong> (GPS do aparelho ou digitada manualmente)
            — tudo visível no CSV e no JSON bruto. Simulações têm marca própria e ficam fora do
            relatório. No walk-test, os pontos formam uma rota contínua a cada N segundos,
            impossível de confundir com dados inventados. Complemente com boas práticas de
            campo: Folha de Campo assinada, fotos do ponto e, quando possível, testemunha do
            cliente. A seção 5 do relatório (“Rastreabilidade das medições”) resume essas
            evidências em linguagem para o contratante.
          </li>
        </Bullets>
      </ManualSection>

      {/* 16 — Solução de problemas */}
      <ManualSection id="problemas" n={16} title="Solução de problemas" icon={Wrench}
        description="Sintoma, causa provável e o que fazer — os casos que aparecem em campo.">
        <FieldTable
          head={["Sintoma", "Causa provável", "O que fazer"]}
          rows={[
            [
              "O botão Capturar GPS não obtém posição",
              "Permissão de localização negada, GPS do aparelho desligado ou aparelho sem GPS (ex.: notebook)",
              "Habilite o GPS e autorize a localização (“Permitir enquanto usa o app”). Se o aparelho não tem GPS ou o ponto é em área coberta, digite a latitude/longitude manualmente: botão de lápis ao lado de Capturar GPS — o teste fica georreferenciado igualmente e o mapa marca “digitado manualmente”.",
            ],
            [
              "O teste não aparece no Mapa",
              "Teste salvo sem GPS",
              "Colete o ponto novamente com a posição capturada. Testes sem GPS continuam válidos no Histórico e no Relatório.",
            ],
            [
              "O app abre vazio (sem testes)",
              "Dados do navegador apagados, modo privado ou navegador diferente do original",
              "Importe o backup JSON mais recente (Configurações → Backup → Importar). Para evitar, use sempre o ícone do app instalado e não limpe os dados do navegador.",
            ],
            [
              "A opção Instalar não aparece",
              "Navegador sem suporte a PWA ou app já instalado",
              "Use Chrome/Edge (Android/desktop) ou Safari (iPhone). No iPhone, abra pelo Safari: Compartilhar → “Adicionar à Tela de Início”.",
            ],
            [
              "A impressão sai cortada ou sem grades",
              "Orientação/margens do navegador",
              "Na janela de impressão, orientação “Retrato”, margens “Padrão” e marque “Gráficos de fundo” se as cores não saírem.",
            ],
            [
              "Erro ao importar um arquivo JSON",
              "Arquivo de outra ferramenta ou corrompido",
              "Use apenas arquivos gerados pelo próprio app (começam com “backup-aldak-fieldtest” ou “backup-protegido-aldak”). Verifique se o download terminou.",
            ],
            [
              "“Senha incorreta” ao importar backup protegido",
              "Senha diferente da usada na exportação",
              "Confirme a senha com quem exportou — ela não é armazenada e não pode ser recuperada. O arquivo só abre com a senha exata.",
            ],
            [
              "O app pede PIN ao abrir (ou voltar de segundo plano)",
              "Bloqueio por PIN ativo — comportamento esperado",
              "Digite o PIN da equipe fornecido pela supervisão (troque em Configurações → Segurança). Para mudar o tempo do bloqueio automático, ajuste em Segurança → Bloqueio automático (1/5/15 min) ou desative o interruptor.",
            ],
            [
              "A coleta contínua parou",
              "Troca de aba ou o aparelho suspendeu o navegador",
              "Volte à aba Novo Teste e toque em Continuar rota. Em rotas longas, mantenha a tela ligada (Configurações de tela do aparelho) e o app em primeiro plano.",
            ],
            [
              "Coordenadas de uma ERB erradas ou ausentes",
              "Cadastro pendente de confirmação em campo",
              "Preencha Latitude/Longitude da estação em Configurações → Estações; a torre passa a aparecer no mapa na hora.",
            ],
          ]}
        />
        <p>
          Não encontrou o problema aqui? Exporte o backup JSON e descreva o sintoma para a
          supervisão — com o arquivo em mãos, o suporte consegue reproduzir e corrigir sem perder
          os dados da campanha.
        </p>
      </ManualSection>
    </div>
  );
}

/* ============================ Helpers de layout ============================ */

function ManualSection({
  id,
  n,
  title,
  description,
  icon: Icon,
  children,
}: {
  id: string;
  n: number;
  title: string;
  description?: string;
  icon: typeof BookOpen;
  children: React.ReactNode;
}) {
  return (
    <Card id={`sec-${id}`} className="scroll-mt-24">
      <CardHeader className="pb-3">
        <div className="flex items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-aldak-navy text-white dark:bg-aldak-deep">
            <Icon className="h-4.5 w-4.5" aria-hidden="true" />
          </span>
          <div>
            <CardTitle className="text-base">
              <span className="mr-1.5 font-mono text-sm text-muted-foreground">{n}.</span>
              {title}
            </CardTitle>
            {description ? <CardDescription>{description}</CardDescription> : null}
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-3 text-sm leading-relaxed">{children}</CardContent>
    </Card>
  );
}

function Bullets({ children }: { children: React.ReactNode }) {
  return <ul className="list-disc space-y-1.5 pl-5">{children}</ul>;
}

function Steps({ children }: { children: React.ReactNode }) {
  return <ol className="list-decimal space-y-1.5 pl-5">{children}</ol>;
}

function Tip({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-sm text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
      <strong>Dica — </strong>
      {children}
    </div>
  );
}

function FieldTable({ head, rows }: { head: [string, ...string[]]; rows: string[][] }) {
  return (
    <div className="overflow-x-auto rounded-lg border">
      <table className="w-full text-sm">
        <thead className="bg-muted/60">
          <tr>
            {head.map((h) => (
              <th
                key={h}
                className={cn(
                  "p-2 font-medium",
                  head.indexOf(h) === 0 ? "text-left" : "text-left"
                )}
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-t">
              {r.map((c, j) => (
                <td key={j} className={cn("p-2 align-top", j === 0 && "font-medium")}>
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function SectionCta({
  label,
  tab,
  onOpenTab,
}: {
  label: string;
  tab: ManualTab;
  onOpenTab?: (t: ManualTab) => void;
}) {
  if (!onOpenTab) return null;
  return (
    <p>
      <Button variant="outline" className="h-9" onClick={() => onOpenTab(tab)}>
        {label}
        <ArrowUp className="ml-2 h-3.5 w-3.5 -rotate-45" aria-hidden="true" />
      </Button>
    </p>
  );
}

const TONE_CLASS: Record<string, string> = {
  blue: "border-sky-200 bg-sky-50 dark:border-sky-900 dark:bg-sky-950/40",
  amber: "border-amber-200 bg-amber-50 dark:border-amber-900 dark:bg-amber-950/40",
  green: "border-emerald-200 bg-emerald-50 dark:border-emerald-900 dark:bg-emerald-950/40",
  navy: "border-indigo-200 bg-indigo-50 dark:border-indigo-900 dark:bg-indigo-950/40",
};

function FlowCard({ title, tone, children }: { title: string; tone: string; children: React.ReactNode }) {
  return (
    <div className={cn("rounded-lg border p-4", TONE_CLASS[tone])}>
      <p className="mb-2 font-semibold">{title}</p>
      <ul className="list-disc space-y-1 pl-5 text-sm">{children}</ul>
    </div>
  );
}

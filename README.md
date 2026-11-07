# ALDAK Tecnologia — Drive Test TETRA

PWA offline para **coleta de cobertura em redes TETRA (DAMM)**. Registra RSSI,
BER, MOS e o retorno de uplink, georreferencia cada ponto, mostra o resultado
sobre um mapa com as ERBs e a operação (via KML) e gera relatórios para o
cliente.

**Todos os dados ficam no aparelho.** Não há servidor, banco de dados nem
telemetria: o app funciona 100% offline e nada é enviado para fora.

---

## Requisitos

- Node.js 20+ (testado no 24)
- npm 10+
- Navegador com Service Worker (Chrome, Edge, Safari 16.4+)

## Instalação

```bash
npm install
```

## Desenvolvimento

```bash
npm run dev        # http://localhost:3000  (log em dev.log)
```

> O Service Worker **não** é registrado em desenvolvimento de propósito: em dev
> os chunks do Next têm nome estável e o cache serviria JavaScript antigo,
> quebrando o HMR. Em produção ele é registrado normalmente.

## Build de produção

```bash
npm run build
```

Gera o servidor autocontido em `.next/standalone/` já com `public/` e
`.next/static/` dentro (necessário para o CSS, os ícones e o `sw.js`).

```bash
npm start          # ou: node .next/standalone/server.js
```

Variáveis: `PORT` (padrão 3000) e `HOSTNAME` (padrão 0.0.0.0).

## Publicação — exige HTTPS

Service Worker, API de GPS e instalação de PWA **só funcionam em origem
segura**. `http://localhost` é exceção; `http://192.168.x.x` **não funciona**.

| Opção | Como |
| --- | --- |
| Servidor próprio | copie `.next/standalone/` para o servidor e rode `node server.js` atrás de um proxy TLS (Caddy/Nginx). O `Caddyfile` do repositório já é um exemplo. |
| Hospedagem gerenciada | Vercel, Cloudflare Pages, Netlify — publique a saída padrão do Next; o HTTPS já vem pronto. |

### Instalar no aparelho

| Aparelho | Passo |
| --- | --- |
| Android / Chrome | abrir a URL HTTPS → banner **Instalar o ALDAK Tecnologia** (ou menu ⋮ → *Instalar aplicativo*) |
| iPhone / iPad (Safari) | ⚠️ o Safari não mostra banner → **Compartilhar → Adicionar à Tela de Início** |
| Notebook (Chrome/Edge) | ícone de instalação na barra de endereço |

### Ao publicar uma nova versão

Altere o nome do cache em `public/sw.js` (`aldak-fieldtest-v7` → `-v8`).
Sem isso os aparelhos já instalados continuam servindo a versão antiga do
JavaScript e das imagens.

---

## Fluxo de coleta em campo

1. **Configurações** — Empresa/Cliente/Projeto, Estações (com lat/lng), Áreas,
   Rádios (ISSI), Operadores e Limiares.
2. **Segurança** — **troque o PIN de fábrica**. O PIN inicial é `2222`.
3. **Novo Teste**
   - **Individual (ponto)** — medição estática: RSSI, BER, MOS, uplink, GPS
     (capturado ou digitado) → **Coletar**.
   - **Contínua (GPS)** — drive test: selecione Área/Estação/ISSI/Operador,
     defina o intervalo (5–60 s) → **Iniciar gravação**. Ao terminar:
     **Parar gravação** → **Salvar N testes**.
4. **Mapa de Cobertura** — importe o KML da operação (áreas, rotas e pontos)
   para comparar o traçado real com o traçado percorrido.
5. **Histórico / Relatório** — CSV, JSON completo e Imprimir/Salvar PDF.
6. **Backup** — em Configurações → Backup. Exporte o `.json` ao fim de cada
   jornada; use **Exportar protegido** para um arquivo com senha
   (PBKDF2-SHA256 150 mil iterações → AES-GCM-256).

> ⚠️ Na coleta contínua os pontos ficam gravados **no aparelho** (sobrevivem a
> travar o app, recarregar ou fechar), mas **só entram no histórico, no mapa e
> no relatório do cliente quando você clica em "Salvar N testes"**.

### Dados de treino

O botão **Carregar exemplo** e o switch **Teste de simulação (treino)** criam
testes fictícios marcados como `simulated`. Eles ficam fora do painel, do mapa
e do relatório entregue ao cliente — mas são visíveis no histórico.

---

## Segurança e privacidade

- **PIN de bloqueio**: a tela de PIN é renderizada sem o conteúdo do app no
  DOM (nem por leitores de tela, nem na impressão). Após 5 tentativas há um
  cooldown de 30 s, que **sobrevive ao recarregamento** (persistido em
  `localStorage`).
- **Cofre de backup**: PBKDF2-SHA256 (150 000 iterações) com salt por arquivo
  → AES-GCM-256. A senha nunca é persistida.
- **Anti-fórmula em CSV**: células que começam com `=`, `+`, `-` ou `@` são
  neutralizadas, para o Excel/Sheets não executar conteúdo exportado.
- **Mascaramento de operador**: o JSON exportado pode ocultar o sobrenome do
  operador (mantém nome + inicial).
- **Cabeçalhos HTTP**: CSP, `X-Frame-Options: DENY`, `nosniff`,
  `Referrer-Policy`, `Permissions-Policy` (GPS liberado só para a própria
  origem), `Cross-Origin-Opener-Policy` e `frame-ancestors 'none'`.
  `unsafe-eval` só é liberado em **desenvolvimento**.
- **Entrada não confiável**: todo backup importado é validado e saneado antes
  de entrar na base (datas, faixas numéricas, GPS, limiares em ordem).

### O que NÃO vai para o repositório

Este repositório é público. Ficam **de fora**, por conterem material do cliente
ou de terceiros:

- `/upload/` — fotos de campo (rádios com número de série), prints de medição
  de RF e o manual do fabricante (DAMM). Só a arte institucional da ALDAK
  entra, porque é a fonte dos fundos.
- `/download/` — PDFs de treinamento/proposta e dados de ERBs do cliente.
- `/db/`, `/prisma/` — o app é 100% client-side, não usa banco de dados.
- `.env` — o app **não precisa de nenhuma variável de ambiente**.

### Topologia da operação não é versionada

A localização das ERBs, os nomes das áreas, os rádios e os operadores são
**dado do cliente** — por isso **não** ficam no código-fonte nem em nenhum
arquivo deste repositório. O app abre sem nenhuma estação cadastrada.

Cada operação registra a sua:

- **Configurações → Estações / Áreas** — cadastro manual, com lat/lng;
- **Configurações → Backup → Importar** — restaura um `.json` de backup;
- **Mapa de Cobertura** — carrega as ERBs de um KML da operação.

Como o app é 100% client-side, a topologia fica persistida no `localStorage`
do próprio aparelho. O botão **"Carregar exemplo"** semeia um conjunto de
**demonstração** (`ERB DEMO 01`…) apenas quando ainda não há topologia — ele
não tem relação com nenhuma rede real.

> **Ao publicar:** não reintroduza coordenadas de torres reais em
> `src/lib/store.ts`. A constante `DEFAULT_STATIONS`/`DEFAULT_AREAS` é vazia de
> propósito, e a topologia de cada cliente deve entrar por backup ou KML.

---

## Estrutura

```
src/
  app/            página única (App Router) + layout
  components/
    app/          telas: painel, teste, mapa, histórico, relatório,
                  configurações, manual, tela de PIN
    ui/           componentes shadcn/Radix
  lib/            store (zustand + persist), avaliação TETRA, validação,
                  segurança (PIN, cifragem), utilidades
public/
  brand/          fundos institucionais e logotipos
  icons/          ícones do PWA
  sw.js           Service Worker (cache versionado)
scripts/          geração de assets e preparação do standalone
```

## Scripts

| Comando | O que faz |
| --- | --- |
| `npm run dev` | servidor de desenvolvimento |
| `npm run build` | build de produção + prepares o standalone |
| `npm start` | serve o standalone em produção |
| `npm run lint` | ESLint (`eslint .`) |
| `npm run prepare:standalone` | copia `public/` e `.next/static/` para o standalone |
| `npm run assets:brand` | regenera os fundos institucionais a partir de `upload/aldak 1.jpg` |
| `npm run assets:icons` | regenera os ícones do PWA |

## Licença

Copyright © ALDAK Tecnologia. Material de terceiros (manual DAMM,
bibliotecas) permanece sob a licença de seus respectivos titulares e **não é
distribuído com este repositório**.

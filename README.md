# GS Stats — Análises Esportivas

Plataforma de análise estatística para **futebol global (campeonatos de A a Z)** e **NBA (player props + times)**, com cards de precisão, linhas ajustáveis em tempo real, hit rate em janelas móveis (Temp., H2H, L5, L10, L15, L20) e ranking automático das **melhores entradas do dia**.

> Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS 4 · Lucide · SVG customizado · Prisma + SQLite · SSE (Server-Sent Events)

---

## 1. Visão geral

| Módulo | O que entrega |
| --- | --- |
| **Dashboard (abas)** | Hero com KPIs do dia, ticker ao vivo e **resultados de ontem com placares**; embaixo, **abas separadas Futebol \| NBA** — cada esporte tem suas próprias melhores entradas, cards, radar e agenda, sem misturar mercados. |
| **Ao vivo** | Página `/ao-vivo`: jogos em andamento com placar/minuto, agenda do dia e encerrados — atualização automática via SSE (5s) + fallback 30s. |
| **Busca global** | Campo no cabeçalho com **autocomplete instantâneo**: ao digitar as primeiras letras aparecem times, ligas e jogadores (15.8k+ entradas, sem acentos/caixa). Resultados completos em `/busca`. |
| **Futebol** | 76 competições (5 confederações), busca instantânea, filtro por país, índice A–Z, jogos do dia por liga, cards por confronto e classificação. |
| **NBA** | Board com 11 mercados de jogador (PTS, REB, AST, 3PM, 3PA, 2PM, PRA, PR, AR, PA, TO), 3 mercados de time (PTS/REB/AST), filtros por mercado/atleta, classificação Leste/Oeste e elencos. |
| **Card de análise** | Cabeçalho com escudo, data, badge da linha, matchup, competição e seletor `− / +`; 4 KPIs (Projeção, Bateu, Score, Matchup); gráfico de barras SVG com linha alvo, valores dentro das barras, eixo X com data + adversário + escudo; tabs de janelas. |
| **Tempo real** | Stream SSE em `/api/live/stream` com jogos reais da ESPN (placar, minuto e período), atualizando a cada 5s. |
| **Dados** | Camada desacoplada `services/sportsApi.ts`: **ESPN sem chave** (jogos, placares, tabelas e histórico real, com cache TTL que atualiza sozinho) + API-Football, Sportmonks, BallDontLie e NBA Stats (chaves opcionais para stats granulares) + mock engine de fallback. |
| **Persistência** | Schema Prisma (SQLite) para ligas, clubes, franquias, atletas, fixtures, séries temporais, game logs, linhas de mercado e snapshots de ranking. |

---

## 2. Rodando localmente (sem chaves de API)

```bash
# 1. dependências
npm install

# 2. ambiente
cp .env.example .env        # Windows: copy .env.example .env

# 3. banco (opcional — a UI roda 100% com o mock engine)
npx prisma generate
npx prisma db push
npm run db:seed

# 4. desenvolvimento
npm run dev                 # http://localhost:3000

# 5. produção local
npm run build && npm start
```

Sem `API_FOOTBALL_KEY` / `BALLDONTLIE_API_KEY`, o **GS Mock Engine** assume automaticamente: 76 ligas, 495 clubes, 94 atletas NBA, 30 franquias, calendário do dia e ~290 linhas de mercado — tudo determinístico (mesma data = mesmos dados).

> **Sem login:** o app é 100% aberto — não existe autenticação, senha nem painel admin. Abra `http://localhost:3000` e use direto.

### Scripts

| Script | Função |
| --- | --- |
| `npm run dev` | Next.js em modo desenvolvimento (Turbopack). |
| `npm run build` / `npm start` | Build e servidor de produção na porta 3000. |
| `npm run typecheck` | `tsc --noEmit`. |
| `npm run db:push` | Sincroniza o schema Prisma com o SQLite. |
| `npm run db:seed` | Popula banco (ligas, times, atletas, fixtures, séries, linhas, ranking). |
| `npm run db:studio` | Prisma Studio. |

---

## 3. Variáveis de ambiente

| Variável | Padrão | Descrição |
| --- | --- | --- |
| `DATABASE_URL` | `file:./dev.db` | SQLite local. Para Postgres troque o provider no schema e use `postgresql://...`. |
| `API_FOOTBALL_KEY` | — | (Opcional, premium) stats granulares de futebol. Sem chave, métricas por jogo são projetadas sobre jogos reais. |
| `SPORTMONKS_API_KEY` | — | Alternativa Sportmonks (futebol). |
| `BALLDONTLIE_API_KEY` | — | (Opcional, premium) game logs reais por jogador da NBA. Sem chave, valores são projetados sobre jogos reais. |
| `NBA_STATS_ENABLED` | `false` | Sinaliza uso da NBA Stats API em ingestões. |
| `NEXT_PUBLIC_SITE_URL` | `http://localhost:3000` | URL pública (links/SEO). |

A resolução é **automática e com fallback**: se o provider falhar, `sportsApi` registra o erro e devolve o mock (`withFallback`).

---

## 4. Arquitetura

```
src/
├── app/
│   ├── page.tsx                  # dashboard (abas Futebol | NBA)
│   ├── ao-vivo/page.tsx          # jogos ao vivo (SSE + fallback 30s)
│   ├── busca/page.tsx            # resultados da busca global
│   ├── futebol/page.tsx          # ligas A–Z + jogos do dia
│   ├── nba/page.tsx              # board de props/time + classificação
│   ├── analise/[id]/page.tsx     # card completo + mercados + série histórica
│   ├── jogo/[id]/page.tsx        # confronto (mandante x visitante)
│   ├── time/[id]/page.tsx        # página do time: info + elenco + análises
│   ├── jogador/[id]/page.tsx     # página do jogador: foto + mercados
│   └── api/
│       ├── live/stream/route.ts  # SSE (5s)
│       ├── live/route.ts         # snapshot imediato
│       ├── best-bets/route.ts    # ranking por esporte
│       ├── fixtures/route.ts     # calendário por esporte/liga/data/status
│       ├── search/route.ts       # busca global (times, ligas, jogadores)
│       ├── leagues/route.ts      # ligas + times NBA
│       ├── cards/[id]/route.ts   # card + mercados relacionados
│       ├── history/route.ts      # séries persistidas (SQLite)
│       └── health/route.ts       # status app/db/providers
├── components/
│   ├── stats/StatsBarCard.tsx    # ★ componente principal
│   ├── charts/StatsBarChart.tsx  # ★ SVG de alta precisão
│   ├── search/GlobalSearch.tsx   # autocomplete do cabeçalho
│   ├── live/{LiveProvider,LiveTicker,LiveMatches}.tsx
│   ├── dashboard/DashboardTabs.tsx # abas Futebol | NBA
│   ├── bets/BestBetsPanel.tsx    # melhores entradas (travável por esporte)
│   ├── nba/NbaBoard.tsx          # filtros de mercado/atleta
│   ├── leagues/LeagueExplorer.tsx
│   └── standings/*, fixtures/*, ui/*, layout/*, brand/*
├── lib/
│   ├── types.ts                  # domínio completo
│   ├── time.ts                   # fuso de São Paulo (fonte única de datas)
│   ├── search.ts                 # índice de busca sem acentos (server)
│   ├── metrics.ts                # 37 métricas (time, jogador e NBA) catalogadas
│   ├── crest.ts                  # fallback SVG de escudos/avatares (quando o logo real falha)
│   ├── engine/
│   │   ├── analytics.ts          # projeção, chance, score, windows
│   │   ├── samples.ts            # séries históricas + game logs
│   │   ├── player-samples.ts     # séries de jogadores de futebol
│   │   ├── players.ts            # cards e perfil de jogadores
│   │   ├── fixtures.ts           # calendário, standings, status ao vivo
│   │   ├── rng.ts                # PRNG determinístico
│   │   └── index.ts              # orquestração de cards/ranking/time
│   ├── data/{leagues,football-teams,nba,players}.ts
│   ├── data/{team-logos,league-logos,football-players,nba-rosters}.json
│   └── db.ts                     # Prisma singleton (server-only)
└── services/sportsApi.ts         # providers + fallback
```

**Separação de responsabilidades:** a UI nunca fala com APIs externas — consome `sportsApi`/engine; o engine é puro (roda no servidor para SSR e no cliente para recalcular o card quando a linha muda).

---

## 5. Modelo de dados (Prisma)

| Tabela | Conteúdo |
| --- | --- |
| `League` | 76 competições de futebol + NBA, país, confederação, fase, prioridade. |
| `Team` | Clubes: força, ataque, defesa, estádio, escudo (logo real + fallback). |
| `Fixture` | Partidas de ambos os esportes, kickoff, status, placar. |
| `StatSample` | Série temporal por time/métrica (Temporada, H2H, L5–L20). |
| `NbaTeam` / `NbaPlayer` | Franquias (pace, offense, defense) e atletas (uso, posição, número). |
| `NbaGameLog` | Box score por jogo (PTS/REB/AST/3PM/3PA/2PM/TO) — base dos combos. |
| `PropLine` | Linha, lado (over/under), projeção, chance, score, hit rate, matchup. |
| `BestBetSnapshot` | Ranking diário por esporte com edge/confiança/motivos. |
| `MetricSnapshot` | Cache genérico/auditoria. |

Para PostgreSQL: altere `provider = "postgresql"` no `prisma/schema.prisma` e rode `npx prisma migrate deploy`.

---

## 6. Escudos reais (futebol, NBA e competições)

Os escudos reais são resolvidos por uma camada de dados offline e cacheados em `src/lib/data/team-logos.json` (clubes/franquias) e `src/lib/data/league-logos.json` (competições):

- **Futebol:** **490/495 clubes (99,0%)** via ESPN CDN (`a.espncdn.com/i/teamlogos/soccer/...`) + complemento TheSportsDB.
- **NBA:** **30/30 franquias** via ESPN (`a.espncdn.com/i/teamlogos/nba/500/{abbr}.png`).
- **Competições:** **76/76 ligas e copas (100%)** + NBA, via ESPN `leaguelogos` e TheSportsDB — inclui Champions League, Europa, Conference, Libertadores, Sudamericana, AFC/CAF/Concacaf, ligas nacionais de A a Z.
- **Fallback automático:** os 5 clubes sem logo (AS FAR, Győr, Botev Plovdiv, HAGL e Mount Pleasant) usam o escudo SVG determinístico da marca — o mesmo fallback vale se o CDN estiver offline/bloqueado (via `onError`).
- Nenhuma URL duplicada entre clubes ou competições.

Atualizar/refazer a coleta:

```bash
npx tsx scripts/fetch-crests.ts           # clubes + NBA (ESPN)
npx tsx scripts/fetch-missing-crests.ts   # completa clubes (TheSportsDB)
npx tsx scripts/fix-crests.ts             # corrige matches ambíguos
npx tsx scripts/fill-espn-search.ts       # casos restantes (busca ESPN)
npx tsx scripts/validate-logos.ts         # cobertura, duplicatas e CDN
npx tsx scripts/fetch-league-logos.ts     # competições (ESPN leaguelogos)
npx tsx scripts/fill-league-logos2.ts     # competições fora do ESPN (TheSportsDB)
```

O arquivo gerado é versionável e não exige rede em runtime (as imagens vêm de CDN pública com cache do navegador).

## 7. Métricas suportadas

### Futebol (13 por time)

| Grupo | Métrica | Linha padrão* |
| --- | --- | --- |
| Ataque | Chutes (finalizações totais) | 11,5 |
| Ataque | Chutes no gol | 4,5 |
| Ataque | Gols marcados | 1,5 |
| Ataque | Escanteios a favor | 5,5 |
| Ataque | Impedimentos | 2,5 |
| Defesa | Desarmes | 17,5 |
| Defesa | Defesas do goleiro | 3,5 |
| Defesa | Gols sofridos | 1,5 |
| Defesa | Escanteios contra | 5,5 |
| Disciplina | Cartões amarelos | 2,5 |
| Disciplina | Cartões provocados | 2,5 |
| Disciplina | Faltas cometidas | 11,5 |
| Disciplina | Faltas sofridas | 11,5 |

\* A linha inicial de cada card é recalculada pela média histórica (`floor(média) + 0,5`) e pode ser ajustada no `− / +`. Mercados “contra” (cartões, faltas, gols sofridos, escanteios contra) entram automaticamente como **Under**.

### NBA — jogador (11 mercados)

`PTS`, `REB`, `AST`, `3PM`, `3PA`, `2PM`, `PRA`, `PR`, `AR`, `PA`, `TO` — passo de 0,5.

### NBA — time (3 mercados)

`PTS`, `REB`, `AST` por jogo (linhas com 1 decimal).

---

## 8. Anatomia do card (`StatsBarCard`)

1. **Cabeçalho**: escudo grande (ou avatar do atleta com número), nome, data/hora + tipo (`TIME` / `MIN · G · #5`), badge `O/U linha Métrica`, confronto `⇄ escudo 🏠 x Adversário`, badges de fase/competição (dourado) e **editor de linha** (`−` / campo digitável / `+` / `100%`).
   - O campo aceita vírgula ou ponto (`10,5` = `10.5`) e recalcula gráfico, KPIs e tabela a cada tecla. `↑/↓` no campo ajustam meio ponto; `Enter` confirma.
   - O botão **100%** posiciona a linha no ponto em que **todos** os jogos da janela ativa batem (ex.: no L5, linha = menor valor − 0,5 em mercados *over*; maior valor + 0,5 em *under*).
2. **KPIs**: Projeção (1 decimal + delta vs linha), Bateu (% da janela ativa + `hits de total`), Score (anel circular 0–100 + `chance`), Matchup (badge A–D + `favorável/neutro/difícil`).
3. **Gráfico** (`StatsBarChart`): barras verdes/vermelhas, valor inteiro dentro da base, linha branca contínua na altura exata da linha com pill no eixo Y, eixo Y com máximo arredondado e `0`, eixo X em **4 níveis** (data, hora, adversário, escudo). Cards ao vivo ganham uma **barra dourada “HOJE”** com o valor atual e o período (ex.: `57'` / `3ºQ`), atualizada por SSE. Responsivo com `ResizeObserver` e scroll horizontal acima de 12 barras.
4. **Tabs**: `Temp.`, `H2H`, `L5`, `L10`, `L15`, `L20` com percentual de acerto; a ativa destaca o gráfico e o KPI “Bateu”.
5. **Série histórica** (na página de análise): tabela dentro do próprio card com data + hora completas de cada jogo, adversário, mando, valor e status `bateu/não bateu` recalculado contra a linha digitada.
6. **Fuso fixo**: todas as datas/horas são geradas e exibidas em `America/Sao_Paulo`, garantindo o mesmo resultado no servidor (SSR) e no navegador — inclusive em VPS com relógio em UTC.

### Fórmulas (implementadas em `lib/engine/analytics.ts`)

- **Projeção**: média ponderada por recência (peso `0,85 → 2,0`) com amortecimento `0,82 · ponderada + 0,18 · simples`.
- **Chance (over)**: `1 − Φ((linha + 0,5 − média) / σ)`, com piso de desvio por métrica; under é o complemento. Limitada a 3–97%.
- **Score**: `36% chance + 26% hit L10 + 16% matchup + 10% consistência + 12% margem sobre a linha` (margem normalizada em 0–100).
- **Matchup**: índice 0–100 → `A ≥ 76`, `B ≥ 60`, `C ≥ 44`, `D < 44`; considera força ofensiva do time e fragilidade defensiva do adversário (no NBA, defesa vs média da liga + uso do atleta).
- **Ranking diário**: `40% score + 26% chance + 12% L5 + 10% L15 + 12% margem + boost ao vivo`, com limite de 2 entradas por mercado para diversificar o painel.

> O card de vitrine **Besiktas × Crystal Palace (14,5 chutes)** usa valores curados (16,8 / 68% / 86 / B) para reproduzir a referência visual. Ao alterar a linha ou a janela, todos os números são recalculados em tempo real.

---

## 9. Tempo real (SSE)

- `GET /api/live/stream` → `text/event-stream`, evento `live`, frame inicial imediato, depois a cada **5s** + heartbeat de 15s.
- `GET /api/live` → snapshot único (fallback/health checks).
- Cliente: `LiveProvider` (um único `EventSource` por sessão) + `useLiveEvent(fixtureId)`.
- Nginx: `proxy_buffering off`, `gzip off`, `proxy_read_timeout 24h` (já incluído em `deploy/nginx.conf`).
- O card exibe faixa `AO VIVO`, minuto/período, valor atual, linha, barra de progresso e uma **barra dourada no gráfico** com o valor corrente do jogo — tudo recalculado a cada 5s e também quando você digita uma nova linha.
- O cabeçalho e o ticker mostram **`atualizado HH:MM:SS`** (fuso America/Sao_Paulo), comprovando que o snapshot SSE está sendo renovado.
- **Recência dos dados:** a amostra mais recente de futebol e NBA é sempre **de ontem** (ex.: 06/12/2026 quando hoje é 07/12/2026), com data e hora individuais de cada jogo. O painel **“Últimos resultados”** lista os placares finais de ontem no dashboard, futebol e NBA.

Exemplo:

```bash
curl -N http://localhost:3000/api/live/stream
```

---

## 10. API REST

| Endpoint | Descrição |
| --- | --- |
| `GET /api/health` | Status do app, banco e providers. |
| `GET /api/live` | Snapshot ao vivo. |
| `GET /api/best-bets?sport=football\|basketball&limit=5` | Ranking com edge/confiança/motivos. |
| `GET /api/fixtures?sport=football&leagueId=premier-league&date=2026-12-06` | Calendário (`date` em fuso de São Paulo). |
| `GET /api/fixtures?status=live,scheduled` | Filtra por status (`live`, `scheduled`, `finished`; aceita lista separada por vírgula). |
| `GET /api/search?q=alperen&limit=12` | Busca global: times, ligas e jogadores (prefixo sem acentos). |
| `GET /api/leagues?sport=basketball` | Ligas e franquias. |
| `GET /api/cards/{id}?line=14.5&related=1` | Card serializado + mercados relacionados. |
| `GET /api/history?entityId=super-lig__besiktas&metric=totalShots` | Série persistida no SQLite. |

Exemplo de card:

```bash
curl "http://localhost:3000/api/cards/destaque-besiktas-crystal-palace?line=15.5"
```

---

## 11. Deploy em VPS

### Docker (recomendado)

```bash
cp .env.example .env
docker compose up -d --build
# http://SEU_IP:3000
```

O `docker-compose.yml` roda `prisma db push` e o seed no primeiro boot e persiste o SQLite no volume `gs-stats-data`.

### Systemd + Nginx (bare metal)

```bash
sudo bash deploy/setup-vps.sh stats.seudominio.com
```

Passos manuais:

```bash
cd /opt/gs-stats
npm ci && npm run build
sudo cp deploy/gs-stats.service /etc/systemd/system/
sudo systemctl enable --now gs-stats
sudo cp deploy/nginx.conf /etc/nginx/sites-available/gs-stats
sudo ln -sf /etc/nginx/sites-available/gs-stats /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d stats.seudominio.com
```

---

## 12. Performance

- Séries e cards são memoizados por processo (TTL 20–30s) e indexados por dia.
- Fontes do dia (mock): ~73ms para os cards de futebol, ~84ms para 264 props NBA, ~17ms para 138 fixtures.
- Gráficos em SVG puro (sem biblioteca de charts) — apenas `lucide-react` no bundle de UI.
- `optimizePackageImports` ativo para ícones.

---

## 13. Elencos, página de time e página de jogador

- **`/time/[id]`**: informações do time (liga, país, estádio/arena, posição, forma, força/ataque/defesa ou ritmo/ofensiva/defensiva), análises do time, destaques do plantel, **elenco completo** clicável e jogos de hoje/ontem.
- **`/jogador/[id]`**: foto, time, posição, número, idade, altura, nacionalidade e **cards de análise individuais** (mesmo componente do time, com linha manual, 100% e janelas L5–L20).
- **Futebol**: **435/495 times (87,9%)** com elenco, **14.734 jogadores** coletados do ESPN. Métricas de jogador: finalizações, chutes no gol, gols, assistências, G+A, passes certos, desarmes, faltas sofridas, cartões e defesas (goleiros).
- **NBA**: **30/30 times**, **531 jogadores**, com **headshots oficiais do ESPN em 100%** dos atletas.
- **Fotos de futebol**: **765 jogadores (5,2%)** com foto real via Wikipedia — a cobertura é alta nos clubes grandes (ex.: Arsenal 24/33) e menor nas ligas menores. Os demais usam avatar com as cores do clube. O ESPN não fornece headshots de futebol e a Wikipedia livre é parcial; a camada está pronta para um provedor licenciado.
- Links de time no cabeçalho dos cards, confronto, tabelas de classificação, elencos NBA e agenda; nomes de times nos jogos também são clicáveis.

Atualizar os elencos:

```bash
npx tsx scripts/fetch-rosters.ts          # elencos ESPN
npx tsx scripts/fill-nba-rosters.ts      # completa NBA
npx tsx scripts/fill-football-rosters.ts # completa futebol via busca ESPN
npx tsx scripts/fetch-football-photos.ts # fotos via Wikipedia
```

## 14. Novidades: busca global, ao vivo e abas

### Busca global com autocomplete

- **Índice:** `src/lib/search.ts` monta ~15.8k entradas (495 clubes, 30 franquias NBA, 77 competições, 14.7k jogadores de futebol, 531 da NBA) com normalização **sem acentos e sem caixa alta** — digitar `alperen` acha *Alperen Şengün*, `jokic` acha *Jokić*, `atlet` acha *Atlético*.
- **Apelidos e contexto:** além do nome, cada entrada indexa **sigla/abbr** (`fla` → Flamengo, `lal` → Los Angeles Lakers), **shortName**, **cidade**, **time do jogador**, **liga e país** — desde a 1ª letra digitada.
- **Autocomplete:** o campo no cabeçalho (`GlobalSearch`) busca a cada 90 ms de digitação via `GET /api/search`, mostra sugestões em dropdown com navegação por teclado (↑ ↓ Enter Esc) e link direto para a página de time/jogador/liga.
- **Resultados completos:** Enter sem sugestão ativa (ou o link "Ver todos") leva para `/busca?q=…`, agrupado em Times / Ligas / Jogadores com escudos reais.

### Modo demonstração × dados reais

- **Jogos, placares, tabelas, ao vivo e histórico: 100% reais via ESPN (sem chave)** — `src/services/espn.ts` busca placar do dia, classificação e os últimos jogos de cada time, com cache TTL (placar 5 min, tabela 1 h, histórico 6 h): tudo atualiza sozinho, todo dia.
- Cobertura ESPN: ligas top da Europa e Américas, copas continentais (Champions, Europa, Libertadores, Sudamericana, AFC) e NBA — 354/495 clubes mapeados + NBA 30/30. Fora da cobertura, o mock determinístico assume (fallback honesto).
- **Valores por métrica/jogador (chutes, PTS etc.):** projetados pelo modelo sobre os jogos reais; com `BALLDONTLIE_API_KEY`, os game logs da NBA passam a ser reais (`bdlPlayerLogs`); `API_FOOTBALL_KEY` reserva o nível premium do futebol.
- **Regra do dia vazio:** `dayFixtures()` (`services/sportsApi.ts`) — se o dia não tem jogo, a grade mostra **os jogos da noite anterior** com o selo "ontem à noite · dd/mm" (usado nos painéis "Jogos de hoje" da NBA e do dashboard). Dia futuro vazio (`?date=`) continua em branco honesto.
### Estatísticas reais por jogo (súmulas ESPN)

- Cada jogo do histórico tem a súmula oficial buscada em `espnEventSummary` (`services/espn.ts`): placar detalhado por time (chutes, alvo, escanteios, faltas, impedimentos, cartões, defesas, desarmes) e boxscore completo na NBA (pontos, rebotes, assistências, bolas de 3, tocos, roubos, minutos por atleta).
- `primeTeamGames`/`primeHistories` (`services/game-stats.ts`) preenchem o cache síncrono lido pelos builders — **os valores dos gráficos passam a ser os oficiais**: ex. Real Madrid 9 chutes (não 16) vs Athletic em 06/12.
- Cache em 2 níveis: memória (24 h) + SQLite `MetricSnapshot(kind='espn-summary')` (30 d). `npm run data:warm` pré-carrega tudo (rode após o deploy e 1x/dia via cron); sem warmup, a primeira visita busca ao vivo.
- Limite honesto: a ESPN não publica atuação individual no futebol — métricas de **jogadores de futebol** continuam projetadas pelo modelo (ancoradas nos jogos reais). Para tê-las reais, configure `API_FOOTBALL_KEY`.
- Se a ESPN bloquear/rate-limitar (403), o sistema usa `curl` do SO como transporte (o WAF bloqueia o fingerprint TLS do Node, mas aceita o do curl) e mantém o fallback mock.

### Página de jogos ao vivo (`/ao-vivo`)

- Lista **ao vivo agora** (placar + minuto), **jogos de hoje** a começar, **encerrados hoje** e **amanhã** (próxima rodada) — futebol e NBA juntos.
- Atualiza sozinha a cada pulso do SSE (5s) com fallback de 30s via `GET /api/fixtures?status=live` (e `?date=AAAA-MM-DD` para amanhã).
- O botão no cabeçalho mostra a contagem de jogos em campo em tempo real.

### Últimos jogos em sequência

- As análises usam os **últimos jogos do time em sequência** (`footballHistory`/`nbaHistory` em `samples.ts`): adversários em rotação determinística pela competição (como tabela real), do mais antigo até **ontem**, com mando e data/hora corretos de SP.
- **Time e jogador consistentes:** cards de jogadores de futebol usam a mesma sequência de jogos do time; na NBA cada um dos 20 jogos é contra um adversário diferente (antes repetia o mesmo).
- Abaixo do gráfico, todo card mostra **"Últimos jogos · em sequência"** (data/hora, casa/fora, adversário com escudo, valor e bateu/não bateu); a tabela completa segue na página de análise.
- `/futebol` tem **"Resultados de hoje"** (jogos do dia já encerrados); a grade cobre todas as ligas/copas do dia, incluindo Champions League.

### Abas Futebol | no dashboard

- `DashboardTabs` separa o painel em **Futebol** e **NBA**: cada aba tem suas próprias melhores entradas (`BestBetsPanel` com `lockedSport`), cards, radar de mercados e agenda — nenhum mercado vaza entre os esportes.
- A aba NBA inclui "Jogos da NBA hoje" com horários de São Paulo.

### Datas corretas (fuso de São Paulo)

- `src/lib/time.ts` é a **fonte única** de datas (`spDateKey`, `spAtHour`, `spAddDays`, `zonedToUtc`): servidor e UI concordam sempre no dia de São Paulo.
- "Últimos resultados" mostra **ontem** corretamente; `/futebol` usa a data de hoje em SP; `GET /api/fixtures?date=` interpreta a data em SP (meio-dia como referência).

---

## 15. Limitações e próximos passos

- O motor mock é **determinístico por dia** e não representa odds reais; é uma base pronta para plugar provedores.
- Odds/linhas de casas de apostas (The Odds API) e modelo de valor esperado (EV) estão previstos na camada de serviços.
- Cobrança automática (Stripe/PIX) ainda não integrada; e-mail/Telegram de alertas e backtesting são evoluções naturais.
- PostgreSQL + TimescaleDB para séries temporais em produção de alto volume.

---

**GS Stats** — conteúdo analítico e estatístico. Não é recomendação de aposta. Jogue com responsabilidade.

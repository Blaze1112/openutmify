# OpenUTM

Tracking de UTMs e atribuição de vendas: um pixel para o site, um webhook para a plataforma de checkout
e um dashboard que cruza vendas com gastos em anúncios (lucro, ROAS, CPA por campanha, UTM e dia).

| Camada | Tecnologia |
|---|---|
| Dashboard | SvelteKit 2 + Tailwind (Vercel) |
| API | Node 20 + Express + TypeScript (Vercel Functions) |
| Base de dados | PostgreSQL (Supabase) + Prisma |

O dashboard faz proxy de `/api/*` para a API, por isso tudo — dashboard, pixel e webhooks — fica num só domínio.

## Como funciona

1. **Pixel** — `<script async src="https://SEU-DOMINIO/api/pixel.js" data-key="CHAVE"></script>`
   guarda as UTMs/click IDs do anúncio (30 dias), envia `PageView`, expõe `openutm.track('Lead')`
   e acrescenta as UTMs + `sck=<visitante>` aos links para outros domínios (checkout).
2. **Webhook de vendas** — `POST /api/webhooks/sales/:chave` (JSON). Idempotente por `order_id`:
   reenvios actualizam o estado (pendente → aprovada → reembolsada). Sem UTMs no corpo, recupera-as
   do último evento do pixel do mesmo visitante (`sck`).
3. **Atribuição** — a venda liga-se à campanha cujo nome (ou ID) bate com `utm_campaign`
   (aceita `Nome|ID`, ex.: `{{campaign.name}}|{{campaign.id}}` na Meta).
4. **Gastos** — registados por campanha e por dia no dashboard (até existir sincronização com as redes).

Corpo aceite pelo webhook:

```json
{
  "order_id": "PED-1001",
  "status": "approved",
  "amount": 97.0,
  "net_amount": 90.5,
  "product": "Nome do produto",
  "payment_method": "pix",
  "utm_source": "facebook",
  "utm_campaign": "Minha Campanha|1234567890",
  "sck": "id-do-visitante"
}
```

## API

| Método | Rota | |
|---|---|---|
| POST | `/api/auth/register` · `/api/auth/login` | conta e sessão (JWT) |
| GET/PATCH | `/api/auth/me` | perfil, mudar nome/senha |
| POST | `/api/auth/me/rotate-key` | nova chave do pixel/webhook |
| GET | `/api/dashboard/summary` · `/profit-by-hour` · `/filters` | KPIs (aceitam `start`, `end`, `tz`, `platform`, `product`, `source`, `accountId`) |
| GET/POST | `/api/campaigns` · `/api/campaigns/accounts` | campanhas e contas de anúncio |
| PATCH | `/api/campaigns/:id/status` · `/budget` | ligar/pausar, orçamento |
| PUT | `/api/campaigns/:id/metrics` | gasto diário `{date, spend, impressions, clicks}` |
| GET/POST/DELETE | `/api/sales` | pedidos |
| GET | `/api/utms/report?groupBy=utm_campaign` · `/api/reports/daily` | relatórios |
| GET | `/api/events` · `/api/events/funnel` | eventos do pixel |
| POST | `/api/events/track` | **público** — eventos do pixel / server-to-server |
| POST | `/api/webhooks/sales/:chave` | **público** — vendas |
| GET | `/api/pixel.js` · `/api/health` | script do pixel, estado |

## Desenvolvimento local

```bash
docker compose up --build        # Postgres + API (3333) + dashboard (5173)
docker compose exec backend npx prisma migrate deploy
docker compose exec backend npm run prisma:seed   # dados de demonstração
```

Sem Docker: `cd backend && cp .env.example .env && npm i && npx prisma migrate deploy && npm run dev`
e noutro terminal `cd frontend && npm i && API_URL=http://localhost:3333 npm run dev`.

## Deploy (Vercel + Supabase)

Dois projectos Vercel a partir deste repositório:

- **API** — Root Directory `backend`, framework Express. Variáveis: `DATABASE_URL` (pooler Supabase, porta 6543,
  `?pgbouncer=true&connection_limit=1`), `DIRECT_URL` (porta 5432), `JWT_SECRET`, `NODE_ENV=production`,
  `FRONTEND_URL` e `PUBLIC_URL` (URL do dashboard).
- **Dashboard** — Root Directory `frontend`, framework SvelteKit. Variável: `API_URL` (URL do projecto da API).

Migrations: `cd backend && npx prisma migrate deploy` com `DIRECT_URL` definido. As tabelas têm RLS ligado sem
políticas, para que a API REST pública do Supabase não lhes aceda; só a API (role `prisma`) as lê.

## Próximos passos

- OAuth e sincronização de gastos com Meta / Google / TikTok (precisa de apps aprovadas em cada rede).
- Envio de conversões server-side (Meta CAPI, Google Enhanced Conversions) a partir dos eventos e vendas.
- Mapeamentos dedicados por plataforma de checkout e validação de assinatura dos webhooks.
- Regras automáticas (pausar por CPA/ROAS), notificações e recuperação de senha por e-mail.

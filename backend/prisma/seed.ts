/**
 * Dados de demonstração para desenvolvimento local.
 * Credenciais configuráveis por SEED_EMAIL / SEED_PASSWORD (por defeito: demo@openutm.local / demo12345).
 * Não correr em produção.
 */
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();
const EMAIL = process.env.SEED_EMAIL || 'demo@openutm.local';
const PASSWORD = process.env.SEED_PASSWORD || 'demo12345';

async function main() {
  if (process.env.NODE_ENV === 'production') throw new Error('Seed desativado em produção');

  await prisma.user.deleteMany({ where: { email: EMAIL } });
  const user = await prisma.user.create({
    data: { email: EMAIL, passwordHash: await bcrypt.hash(PASSWORD, 10), name: 'Conta Demo' },
  });

  const meta = await prisma.adAccount.create({
    data: { userId: user.id, platform: 'META', accountId: 'act_demo', accountName: 'Demo - Meta Ads' },
  });
  const google = await prisma.adAccount.create({
    data: { userId: user.id, platform: 'GOOGLE', accountId: 'gads_demo', accountName: 'Demo - Google Ads' },
  });

  const camps = await Promise.all([
    prisma.campaign.create({ data: { adAccountId: meta.id, name: 'Campanha Demo A', status: 'ACTIVE', budget: 50, platform: 'META', externalId: '1001' } }),
    prisma.campaign.create({ data: { adAccountId: meta.id, name: 'Campanha Demo B', status: 'ACTIVE', budget: 30, platform: 'META', externalId: '1002' } }),
    prisma.campaign.create({ data: { adAccountId: google.id, name: 'Search Demo', status: 'PAUSED', budget: 80, platform: 'GOOGLE', externalId: '2001' } }),
  ]);

  const today = new Date();
  for (let d = 0; d < 14; d++) {
    const day = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - d, 12));
    for (const c of camps) {
      const spend = 20 + ((d * 7 + c.name.length) % 30);
      await prisma.campaignMetric.create({
        data: { campaignId: c.id, date: day, spend, impressions: spend * 120, clicks: spend * 3, conversions: 2 },
      });
    }
    for (let i = 0; i < 4; i++) {
      const c = camps[(d + i) % camps.length];
      const status = i === 3 ? (d % 3 === 0 ? 'REEMBOLSADA' : 'PENDENTE') : 'APROVADA';
      const created = new Date(day.getTime() - 12 * 3600e3 + ((d * 5 + i * 6) % 24) * 3600e3);
      await prisma.sale.create({
        data: {
          userId: user.id, orderId: `demo-${d}-${i}`, campaignId: c.id, product: i % 2 ? 'Produto Demo Pro' : 'Produto Demo',
          paymentMethod: ['PIX', 'CARTAO', 'BOLETO'][i % 3], saleType: status,
          amount: i % 2 ? 197 : 97, revenue: i % 2 ? 187 : 92, cost: 10, profit: i % 2 ? 177 : 82, roas: 0,
          utmSource: c.platform === 'META' ? 'facebook' : 'google', utmMedium: 'cpc', utmCampaign: `${c.name}|${c.externalId}`,
          createdAt: created,
        },
      });
    }
  }

  console.log(`Seed concluído. Login: ${EMAIL} (senha definida em SEED_PASSWORD ou a predefinida de desenvolvimento)`);
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());

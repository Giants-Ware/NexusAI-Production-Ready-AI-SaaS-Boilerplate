import { authenticateRequest } from '@/lib/auth-guard';
import { db } from '@/lib/db';
import { success, error } from '@/lib/api-response';

export async function GET(request: Request) {
  try {
    const auth = await authenticateRequest(request);
    if (auth instanceof Response) return auth;

    const { searchParams } = new URL(request.url);
    const days = parseInt(searchParams.get('days') || '30');

    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

    const [records, subscription, totalAgg] = await Promise.all([
      db.usageRecord.findMany({
        where: { userId: auth.userId, createdAt: { gte: since } },
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          type: true,
          model: true,
          tokensInput: true,
          tokensOutput: true,
          tokensTotal: true,
          latencyMs: true,
          createdAt: true,
        },
      }),
      db.subscription.findUnique({ where: { userId: auth.userId } }),
      db.usageRecord.aggregate({
        where: { userId: auth.userId, createdAt: { gte: since } },
        _sum: { tokensTotal: true, latencyMs: true },
        _count: true,
      }),
    ]);

    // Group by day
    const byDay: Record<string, { tokens: number; requests: number }> = {};
    for (const r of records) {
      const day = r.createdAt.toISOString().split('T')[0];
      if (!byDay[day]) byDay[day] = { tokens: 0, requests: 0 };
      byDay[day].tokens += r.tokensTotal;
      byDay[day].requests += 1;
    }

    return success({
      subscription,
      totalTokens: totalAgg._sum.tokensTotal || 0,
      totalRequests: totalAgg._count || 0,
      averageLatency: totalAgg._count ? Math.round((totalAgg._sum.latencyMs || 0) / totalAgg._count) : 0,
      byDay: Object.entries(byDay).map(([date, data]) => ({ date, ...data })),
    });
  } catch (err: unknown) {
    console.error('Usage stats error:', err);
    return error('Failed to get usage stats', 500);
  }
}

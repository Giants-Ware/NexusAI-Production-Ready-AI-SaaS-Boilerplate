import { authenticateRequest, requireAdmin } from '@/lib/auth-guard';
import { db } from '@/lib/db';
import { success, error } from '@/lib/api-response';

export async function GET(request: Request) {
  try {
    const auth = await authenticateRequest(request);
    if (auth instanceof Response) return auth;

    const adminCheck = await requireAdmin(auth);
    if (adminCheck) return adminCheck;

    const [
      totalUsers,
      totalOrganizations,
      totalConversations,
      totalMessages,
      usageAgg,
      planDist,
    ] = await Promise.all([
      db.user.count(),
      db.organization.count(),
      db.conversation.count(),
      db.message.count(),
      db.usageRecord.aggregate({
        _sum: { tokensTotal: true, latencyMs: true },
        _count: true,
      }),
      db.subscription.groupBy({
        by: ['plan'],
        _count: true,
      }),
    ]);

    // Last 30 days stats
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const recentUsage = await db.usageRecord.findMany({
      where: { createdAt: { gte: thirtyDaysAgo } },
      select: { createdAt: true, tokensTotal: true },
      orderBy: { createdAt: 'asc' },
    });

    const requestsByDay: Record<string, number> = {};
    const tokensByDay: Record<string, number> = {};
    for (const r of recentUsage) {
      const day = r.createdAt.toISOString().split('T')[0];
      requestsByDay[day] = (requestsByDay[day] || 0) + 1;
      tokensByDay[day] = (tokensByDay[day] || 0) + r.tokensTotal;
    }

    return success({
      totalUsers,
      totalOrganizations,
      totalConversations,
      totalMessages,
      totalTokensUsed: usageAgg._sum.tokensTotal || 0,
      averageLatency: usageAgg._count ? Math.round((usageAgg._sum.latencyMs || 0) / usageAgg._count) : 0,
      planDistribution: planDist.map(p => ({ plan: p.plan, count: p._count })),
      requestsByDay: Object.entries(requestsByDay).map(([date, count]) => ({ date, count })),
      tokensByDay: Object.entries(tokensByDay).map(([date, tokens]) => ({ date, tokens })),
    });
  } catch (err: unknown) {
    console.error('Admin stats error:', err);
    return error('Failed to get admin stats', 500);
  }
}

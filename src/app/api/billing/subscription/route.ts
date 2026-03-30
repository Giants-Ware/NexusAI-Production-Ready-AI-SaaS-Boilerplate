import { authenticateRequest } from '@/lib/auth-guard';
import { db } from '@/lib/db';
import { success, error } from '@/lib/api-response';

export async function GET(request: Request) {
  try {
    const auth = await authenticateRequest(request);
    if (auth instanceof Response) return auth;

    let subscription = await db.subscription.findUnique({
      where: { userId: auth.userId },
    });

    if (!subscription) {
      subscription = await db.subscription.create({
        data: {
          userId: auth.userId,
          plan: 'FREE',
          status: 'ACTIVE',
          requestsLimit: 50,
          tokensLimit: 100000,
          currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
        },
      });
    }

    return success(subscription);
  } catch (err: unknown) {
    console.error('Get subscription error:', err);
    return error('Failed to get subscription', 500);
  }
}

export async function PUT(request: Request) {
  try {
    const auth = await authenticateRequest(request);
    if (auth instanceof Response) return auth;

    const body = (await request.json()) as { plan: 'FREE' | 'PRO' };
    const { plan } = body;

    if (!plan || !['FREE', 'PRO'].includes(plan)) {
      return error('Invalid plan. Must be FREE or PRO');
    }

    const limits = {
      FREE: { requests: 50, tokens: 100000 },
      PRO: { requests: 1000, tokens: 5000000 },
    };

    const subscription = await db.subscription.update({
      where: { userId: auth.userId },
      data: {
        plan,
        requestsLimit: limits[plan].requests,
        tokensLimit: limits[plan].tokens,
        currentPeriodStart: new Date().toISOString(),
        currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
      },
    });

    return success(subscription, `Subscription updated to ${plan}`);
  } catch (err: unknown) {
    console.error('Update subscription error:', err);
    return error('Failed to update subscription', 500);
  }
}

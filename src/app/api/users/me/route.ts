import { authenticateRequest } from '@/lib/auth-guard';
import { db } from '@/lib/db';
import { success, error } from '@/lib/api-response';

export async function GET(request: Request) {
  try {
    const auth = await authenticateRequest(request);

    if (auth instanceof Response) {
      return auth;
    }

    const user = await db.user.findUnique({
      where: { id: auth.userId },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        avatar: true,
        isVerified: true,
        createdAt: true,
        updatedAt: true,
        subscription: true,
        organizations: {
          select: {
            organizationId: true,
            role: true,
            organization: {
              select: { id: true, name: true, slug: true, logo: true },
            },
          },
        },
      },
    });

    if (!user) {
      return error('User not found', 404);
    }

    return success(user);
  } catch (err: unknown) {
    console.error('Get user error:', err);
    return error('Internal server error', 500);
  }
}

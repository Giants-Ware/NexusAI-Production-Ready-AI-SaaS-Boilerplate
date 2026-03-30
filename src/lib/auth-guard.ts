import { verifyAccessToken } from './auth';
import { unauthorized, forbidden } from './api-response';
import { db } from './db';

export interface AuthContext {
  userId: string;
  email: string;
  role: string;
}

export async function authenticateRequest(request: Request): Promise<AuthContext | Response> {
  const authHeader = request.headers.get('authorization');

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return unauthorized('Missing or invalid authorization header');
  }

  const token = authHeader.substring(7);
  const payload = verifyAccessToken(token);

  if (!payload) {
    return unauthorized('Invalid or expired access token');
  }

  // Verify user still exists
  const user = await db.user.findUnique({
    where: { id: payload.userId },
    select: { id: true, email: true, role: true, isVerified: true },
  });

  if (!user) {
    return unauthorized('User not found');
  }

  return {
    userId: user.id,
    email: user.email,
    role: user.role,
  };
}

export async function requireAdmin(auth: AuthContext): Promise<Response | null> {
  if (auth.role !== 'ADMIN') {
    return forbidden('Admin access required');
  }
  return null;
}

export async function requireOrgRole(
  auth: AuthContext,
  orgId: string,
  allowedRoles: string[] = ['OWNER', 'ADMIN', 'MEMBER']
): Promise<Response | null> {
  const membership = await db.organizationMember.findUnique({
    where: {
      userId_organizationId: {
        userId: auth.userId,
        organizationId: orgId,
      },
    },
    select: { role: true },
  });

  if (!membership || !allowedRoles.includes(membership.role)) {
    return forbidden('Insufficient organization permissions');
  }

  return null;
}

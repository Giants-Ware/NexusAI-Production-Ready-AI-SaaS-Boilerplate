import { NextRequest } from 'next/server';
import { db } from '@/lib/db';
import { verifyRefreshToken, generateAccessToken, generateRefreshToken } from '@/lib/auth';
import { success, error, unauthorized } from '@/lib/api-response';
import type { RefreshRequest } from '@/types';

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as RefreshRequest;
    const { refreshToken } = body;

    if (!refreshToken) {
      return unauthorized('Refresh token is required');
    }

    const payload = verifyRefreshToken(refreshToken);

    if (!payload) {
      return unauthorized('Invalid or expired refresh token');
    }

    // Verify token exists in DB and not expired
    const storedToken = await db.refreshToken.findUnique({
      where: { token: refreshToken },
      include: { user: { select: { id: true, email: true, role: true, isVerified: true } } },
    });

    if (!storedToken || storedToken.user.id !== payload.userId) {
      return unauthorized('Invalid refresh token');
    }

    if (new Date(storedToken.expiresAt) < new Date()) {
      await db.refreshToken.delete({ where: { id: storedToken.id } });
      return unauthorized('Refresh token expired');
    }

    // Delete the used refresh token (rotation pattern)
    await db.refreshToken.delete({ where: { id: storedToken.id } });

    const newTokenPayload = {
      userId: storedToken.user.id,
      email: storedToken.user.email,
      role: storedToken.user.role,
    };

    const newAccessToken = generateAccessToken(newTokenPayload);
    const newRefreshToken = generateRefreshToken(newTokenPayload);

    await db.refreshToken.create({
      data: {
        token: newRefreshToken,
        userId: storedToken.user.id,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
      },
    });

    return success({
      accessToken: newAccessToken,
      refreshToken: newRefreshToken,
    });
  } catch (err: unknown) {
    console.error('Refresh token error:', err);
    return error('Internal server error', 500);
  }
}

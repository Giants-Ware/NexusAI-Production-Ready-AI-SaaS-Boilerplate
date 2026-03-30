import { NextRequest } from 'next/server';
import { db } from '@/lib/db';
import { comparePassword, generateAccessToken, generateRefreshToken } from '@/lib/auth';
import { success, error } from '@/lib/api-response';
import type { LoginRequest } from '@/types';

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as LoginRequest;
    const { email, password } = body;

    if (!email || !password) {
      return error('Email and password are required');
    }

    const user = await db.user.findUnique({
      where: { email: email.toLowerCase() },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        avatar: true,
        isVerified: true,
        passwordHash: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    if (!user || !user.passwordHash) {
      return error('Invalid email or password', 401);
    }

    if (!comparePassword(password, user.passwordHash)) {
      return error('Invalid email or password', 401);
    }

    const tokenPayload = {
      userId: user.id,
      email: user.email,
      role: user.role,
    };

    const accessToken = generateAccessToken(tokenPayload);
    const refreshToken = generateRefreshToken(tokenPayload);

    await db.refreshToken.create({
      data: {
        token: refreshToken,
        userId: user.id,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
      },
    });

    const { passwordHash: _, ...userWithoutPassword } = user;

    return success({
      user: userWithoutPassword,
      accessToken,
      refreshToken,
    });
  } catch (err: unknown) {
    console.error('Login error:', err);
    return error('Internal server error', 500);
  }
}

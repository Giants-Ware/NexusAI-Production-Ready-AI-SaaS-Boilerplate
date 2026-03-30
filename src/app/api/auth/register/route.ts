import { NextRequest } from 'next/server';
import { db } from '@/lib/db';
import { hashPassword, generateAccessToken, generateRefreshToken } from '@/lib/auth';
import { success, error } from '@/lib/api-response';
import type { RegisterRequest } from '@/types';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as RegisterRequest;
    const { email, password, name } = body;

    if (!email || !password) {
      return error('Email and password are required');
    }

    if (!EMAIL_REGEX.test(email)) {
      return error('Invalid email format');
    }

    if (password.length < 8) {
      return error('Password must be at least 8 characters');
    }

    const existingUser = await db.user.findUnique({
      where: { email: email.toLowerCase() },
    });

    if (existingUser) {
      return error('An account with this email already exists', 409);
    }

    const passwordHash = hashPassword(password);

    const user = await db.user.create({
      data: {
        email: email.toLowerCase(),
        name: name || null,
        passwordHash,
        role: 'USER',
        isVerified: true, // Auto-verify for demo
        subscription: {
          create: {
            plan: 'FREE',
            status: 'ACTIVE',
            requestsLimit: 50,
            tokensLimit: 100000,
            currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
          },
        },
      },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        avatar: true,
        isVerified: true,
        createdAt: true,
        updatedAt: true,
      },
    });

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

    return success(
      {
        user,
        accessToken,
        refreshToken,
      },
      'Account created successfully',
      201
    );
  } catch (err: unknown) {
    console.error('Registration error:', err);
    return error('Internal server error', 500);
  }
}

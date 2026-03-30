import { authenticateRequest } from '@/lib/auth-guard';
import { db } from '@/lib/db';
import { success, error } from '@/lib/api-response';
import type { CreateOrgRequest } from '@/types';

export async function GET(request: Request) {
  try {
    const auth = await authenticateRequest(request);
    if (auth instanceof Response) return auth;

    const organizations = await db.organizationMember.findMany({
      where: { userId: auth.userId },
      include: {
        organization: {
          include: {
            _count: { select: { members: true, conversations: true } },
          },
        },
      },
      orderBy: { joinedAt: 'desc' },
    });

    return success(
      organizations.map(m => ({
        ...m.organization,
        memberRole: m.role,
        memberCount: m.organization._count.members,
        conversationCount: m.organization._count.conversations,
      }))
    );
  } catch (err: unknown) {
    console.error('List organizations error:', err);
    return error('Failed to list organizations', 500);
  }
}

export async function POST(request: Request) {
  try {
    const auth = await authenticateRequest(request);
    if (auth instanceof Response) return auth;

    const body = (await request.json()) as CreateOrgRequest;
    const { name, description, slug } = body;

    if (!name) {
      return error('Organization name is required');
    }

    const orgSlug = slug || name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

    const existing = await db.organization.findUnique({ where: { slug: orgSlug } });
    if (existing) {
      return error('Organization slug already taken', 409);
    }

    const organization = await db.organization.create({
      data: {
        name,
        slug: orgSlug,
        description: description || null,
        ownerId: auth.userId,
        members: {
          create: {
            userId: auth.userId,
            role: 'OWNER',
          },
        },
      },
    });

    return success(organization, 'Organization created', 201);
  } catch (err: unknown) {
    console.error('Create organization error:', err);
    return error('Failed to create organization', 500);
  }
}

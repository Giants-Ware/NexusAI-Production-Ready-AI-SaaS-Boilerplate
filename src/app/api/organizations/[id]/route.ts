import { authenticateRequest, requireOrgRole } from '@/lib/auth-guard';
import { db } from '@/lib/db';
import { success, error, notFound } from '@/lib/api-response';
import type { UpdateOrgRequest } from '@/types';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await authenticateRequest(request);
    if (auth instanceof Response) return auth;
    const { id } = await params;

    const permCheck = await requireOrgRole(auth, id);
    if (permCheck) return permCheck;

    const org = await db.organization.findUnique({
      where: { id },
      include: {
        members: {
          include: {
            user: { select: { id: true, name: true, email: true, avatar: true } },
          },
          orderBy: { joinedAt: 'asc' },
        },
        _count: { select: { conversations: true } },
      },
    });

    if (!org) return notFound('Organization not found');

    return success(org);
  } catch (err: unknown) {
    console.error('Get organization error:', err);
    return error('Failed to get organization', 500);
  }
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await authenticateRequest(request);
    if (auth instanceof Response) return auth;
    const { id } = await params;

    const permCheck = await requireOrgRole(auth, id, ['OWNER', 'ADMIN']);
    if (permCheck) return permCheck;

    const body = (await request.json()) as UpdateOrgRequest;
    const org = await db.organization.update({
      where: { id },
      data: {
        ...(body.name && { name: body.name }),
        ...(body.description !== undefined && { description: body.description }),
      },
    });

    return success(org, 'Organization updated');
  } catch (err: unknown) {
    console.error('Update organization error:', err);
    return error('Failed to update organization', 500);
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await authenticateRequest(request);
    if (auth instanceof Response) return auth;
    const { id } = await params;

    const permCheck = await requireOrgRole(auth, id, ['OWNER']);
    if (permCheck) return permCheck;

    await db.organization.delete({ where: { id } });

    return success(null, 'Organization deleted');
  } catch (err: unknown) {
    console.error('Delete organization error:', err);
    return error('Failed to delete organization', 500);
  }
}

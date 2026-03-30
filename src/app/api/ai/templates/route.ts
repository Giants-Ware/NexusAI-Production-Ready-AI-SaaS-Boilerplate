import { authenticateRequest } from '@/lib/auth-guard';
import { db } from '@/lib/db';
import { success, error } from '@/lib/api-response';
import type { CreateTemplateRequest } from '@/types';

export async function GET(request: Request) {
  try {
    const auth = await authenticateRequest(request);
    if (auth instanceof Response) return auth;

    const { searchParams } = new URL(request.url);
    const category = searchParams.get('category');
    const orgId = searchParams.get('organizationId');

    const where: Record<string, unknown> = {
      OR: [
        { isPublic: true },
        { userId: auth.userId },
      ],
    };

    if (category) where.category = category;
    if (orgId) where.organizationId = orgId;

    const templates = await db.promptTemplate.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        name: true,
        description: true,
        content: true,
        category: true,
        isPublic: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    return success(templates);
  } catch (err: unknown) {
    console.error('List templates error:', err);
    return error('Failed to list templates', 500);
  }
}

export async function POST(request: Request) {
  try {
    const auth = await authenticateRequest(request);
    if (auth instanceof Response) return auth;

    const body = (await request.json()) as CreateTemplateRequest;
    const { name, content, description, category, isPublic, organizationId } = body;

    if (!name || !content) {
      return error('Name and content are required');
    }

    const template = await db.promptTemplate.create({
      data: {
        name,
        content,
        description: description || null,
        category: category || null,
        isPublic: isPublic || false,
        userId: auth.userId,
        organizationId: organizationId || null,
      },
    });

    return success(template, 'Template created', 201);
  } catch (err: unknown) {
    console.error('Create template error:', err);
    return error('Failed to create template', 500);
  }
}

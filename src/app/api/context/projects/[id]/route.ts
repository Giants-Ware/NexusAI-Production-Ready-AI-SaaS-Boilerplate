import { authenticateRequest } from '@/lib/auth-guard';
import { db } from '@/lib/db';
import { success, error, notFound } from '@/lib/api-response';
import { rm } from 'fs/promises';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await authenticateRequest(request);
    if (auth instanceof Response) return auth;
    const { id } = await params;

    const project = await db.project.findUnique({
      where: { id, userId: auth.userId },
      include: {
        files: {
          select: {
            id: true,
            path: true,
            filename: true,
            extension: true,
            language: true,
            size: true,
            lineCount: true,
            content: true,
            _count: { select: { chunks: true } },
          },
          orderBy: { path: 'asc' },
        },
      },
    });

    if (!project) return notFound('Project not found');

    return success(project);
  } catch (err: unknown) {
    console.error('Get project error:', err);
    return error('Failed to get project', 500);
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

    const project = await db.project.findUnique({
      where: { id, userId: auth.userId },
    });

    if (!project) return notFound('Project not found');

    // Delete all related data (cascade handles files and chunks)
    await db.project.delete({ where: { id } });

    return success(null, 'Project deleted');
  } catch (err: unknown) {
    console.error('Delete project error:', err);
    return error('Failed to delete project', 500);
  }
}

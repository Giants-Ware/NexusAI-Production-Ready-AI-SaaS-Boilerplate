import { authenticateRequest } from '@/lib/auth-guard';
import { db } from '@/lib/db';
import { success, error } from '@/lib/api-response';

export async function GET(request: Request) {
  try {
    const auth = await authenticateRequest(request);
    if (auth instanceof Response) return auth;

    const { searchParams } = new URL(request.url);
    const projectId = searchParams.get('projectId');

    if (!projectId) {
      return error('projectId is required');
    }

    // Verify project ownership
    const project = await db.project.findUnique({
      where: { id: projectId, userId: auth.userId },
    });

    if (!project) {
      return error('Project not found', 404);
    }

    const files = await db.projectFile.findMany({
      where: { projectId, userId: auth.userId },
      select: {
        id: true,
        path: true,
        filename: true,
        extension: true,
        language: true,
        size: true,
        lineCount: true,
        _count: { select: { chunks: true } },
      },
      orderBy: { path: 'asc' },
    });

    return success({ files, project });
  } catch (err: unknown) {
    console.error('Context files error:', err);
    return error('Failed to list files', 500);
  }
}

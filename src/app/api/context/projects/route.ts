import { authenticateRequest } from '@/lib/auth-guard';
import { db } from '@/lib/db';
import { success, error } from '@/lib/api-response';

export async function GET(request: Request) {
  try {
    const auth = await authenticateRequest(request);
    if (auth instanceof Response) return auth;

    const projects = await db.project.findMany({
      where: { userId: auth.userId },
      select: {
        id: true,
        name: true,
        description: true,
        status: true,
        fileCount: true,
        chunkCount: true,
        totalSize: true,
        createdAt: true,
        updatedAt: true,
      },
      orderBy: { updatedAt: 'desc' },
    });

    return success(projects);
  } catch (err: unknown) {
    console.error('List projects error:', err);
    return error('Failed to list projects', 500);
  }
}

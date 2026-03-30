import { authenticateRequest } from '@/lib/auth-guard';
import { db } from '@/lib/db';
import { success, error, notFound } from '@/lib/api-response';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await authenticateRequest(request);
    if (auth instanceof Response) return auth;
    const { id } = await params;

    const file = await db.projectFile.findUnique({
      where: { id },
      select: {
        id: true,
        projectId: true,
        userId: true,
        path: true,
        filename: true,
        extension: true,
        language: true,
        size: true,
        lineCount: true,
        content: true,
        _count: { select: { chunks: true } },
      },
    });

    if (!file || file.userId !== auth.userId) {
      return notFound('File not found');
    }

    return success(file);
  } catch (err: unknown) {
    console.error('Get context file error:', err);
    return error('Failed to get file', 500);
  }
}

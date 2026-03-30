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

    const conversation = await db.conversation.findUnique({
      where: { id },
      include: {
        messages: {
          orderBy: { createdAt: 'asc' },
          select: {
            id: true,
            role: true,
            content: true,
            tokensUsed: true,
            model: true,
            latencyMs: true,
            createdAt: true,
          },
        },
      },
    });

    if (!conversation || conversation.userId !== auth.userId) {
      return notFound('Conversation not found');
    }

    return success(conversation);
  } catch (err: unknown) {
    console.error('Get conversation error:', err);
    return error('Failed to get conversation', 500);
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

    const conversation = await db.conversation.findUnique({
      where: { id },
    });

    if (!conversation || conversation.userId !== auth.userId) {
      return notFound('Conversation not found');
    }

    await db.conversation.delete({ where: { id } });

    return success(null, 'Conversation deleted');
  } catch (err: unknown) {
    console.error('Delete conversation error:', err);
    return error('Failed to delete conversation', 500);
  }
}

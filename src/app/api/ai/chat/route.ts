import { authenticateRequest } from '@/lib/auth-guard';
import { db } from '@/lib/db';
import { success, error } from '@/lib/api-response';
import { getAIService } from '@/lib/ai-provider';
import type { ChatRequest } from '@/types';

export async function POST(request: Request) {
  try {
    const auth = await authenticateRequest(request);
    if (auth instanceof Response) return auth;

    const body = (await request.json()) as ChatRequest;
    const { message, conversationId, systemPrompt, organizationId } = body;

    if (!message?.trim()) {
      return error('Message is required');
    }

    // Check subscription limits
    const subscription = await db.subscription.findUnique({
      where: { userId: auth.userId },
    });

    if (subscription) {
      if (subscription.requestsUsed >= subscription.requestsLimit) {
        return error('Request limit reached. Please upgrade your plan.', 429, 'RATE_LIMITED');
      }
      if (subscription.tokensUsed >= subscription.tokensLimit) {
        return error('Token limit reached. Please upgrade your plan.', 429, 'RATE_LIMITED');
      }
    }

    // Get or create conversation
    let convId = conversationId;
    if (!convId) {
      const title = message.slice(0, 50) + (message.length > 50 ? '...' : '');
      const conv = await db.conversation.create({
        data: {
          userId: auth.userId,
          organizationId: organizationId || null,
          title,
        },
      });
      convId = conv.id;
    } else {
      // Verify ownership
      const conv = await db.conversation.findUnique({
        where: { id: convId },
      });
      if (!conv || conv.userId !== auth.userId) {
        return error('Conversation not found', 404);
      }
    }

    // Get recent messages for context (last 20)
    const recentMessages = await db.message.findMany({
      where: { conversationId: convId },
      orderBy: { createdAt: 'asc' },
      take: 20,
      select: { role: true, content: true },
    });

    // Save user message
    await db.message.create({
      data: {
        conversationId: convId,
        role: 'user',
        content: message,
      },
    });

    // Call AI
    const aiService = getAIService();
    const aiMessages = recentMessages.map(m => ({
      role: m.role as 'user' | 'assistant',
      content: m.content,
    }));
    aiMessages.push({ role: 'user', content: message });

    const startTime = Date.now();
    const result = await aiService.chat({
      messages: aiMessages,
      systemPrompt: systemPrompt || 'You are a helpful AI assistant. Be concise and accurate in your responses.',
    });
    const latencyMs = Date.now() - startTime;

    // Save assistant message
    const assistantMessage = await db.message.create({
      data: {
        conversationId: convId,
        role: 'assistant',
        content: result.content,
        tokensUsed: result.usage.totalTokens,
        model: 'default',
        latencyMs,
      },
    });

    // Update usage
    if (subscription) {
      await db.subscription.update({
        where: { userId: auth.userId },
        data: {
          requestsUsed: { increment: 1 },
          tokensUsed: { increment: result.usage.totalTokens },
        },
      });
    }

    // Track usage
    await db.usageRecord.create({
      data: {
        userId: auth.userId,
        organizationId: organizationId || null,
        type: 'chat',
        model: 'default',
        tokensInput: result.usage.promptTokens,
        tokensOutput: result.usage.completionTokens,
        tokensTotal: result.usage.totalTokens,
        latencyMs,
        endpoint: '/api/ai/chat',
      },
    });

    // Update conversation title if it's the first message
    const messageCount = await db.message.count({ where: { conversationId: convId } });
    if (messageCount <= 2) {
      await db.conversation.update({
        where: { id: convId },
        data: { title: message.slice(0, 50) + (message.length > 50 ? '...' : '') },
      });
    }

    return success({
      message: assistantMessage,
      conversationId: convId,
      usage: result.usage,
    });
  } catch (err: unknown) {
    console.error('Chat error:', err);
    return error('Failed to process chat request', 500);
  }
}

import { authenticateRequest } from '@/lib/auth-guard';
import { db } from '@/lib/db';
import { error } from '@/lib/api-response';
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
    }

    // Get recent messages for context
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

    // Stream response
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        try {
          const aiService = getAIService();
          const aiMessages = recentMessages.map(m => ({
            role: m.role as 'user' | 'assistant',
            content: m.content,
          }));
          aiMessages.push({ role: 'user', content: message });

          const startTime = Date.now();
          let fullContent = '';
          let totalUsage = { promptTokens: 0, completionTokens: 0, totalTokens: 0 };

          for await (const chunk of aiService.stream({
            messages: aiMessages,
            systemPrompt: systemPrompt || 'You are a helpful AI assistant. Be concise and accurate in your responses.',
          })) {
            if (chunk.type === 'token') {
              fullContent += chunk.content;
              const data = JSON.stringify({ type: 'token', content: chunk.content });
              controller.enqueue(encoder.encode(`data: ${data}\n\n`));
            } else if (chunk.type === 'done' && chunk.usage) {
              totalUsage = chunk.usage;
              const latencyMs = Date.now() - startTime;

              // Save assistant message
              await db.message.create({
                data: {
                  conversationId: convId!,
                  role: 'assistant',
                  content: fullContent,
                  tokensUsed: totalUsage.totalTokens,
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
                    tokensUsed: { increment: totalUsage.totalTokens },
                  },
                });
              }

              // Track usage
              await db.usageRecord.create({
                data: {
                  userId: auth.userId,
                  organizationId: organizationId || null,
                  type: 'stream',
                  model: 'default',
                  tokensInput: totalUsage.promptTokens,
                  tokensOutput: totalUsage.completionTokens,
                  tokensTotal: totalUsage.totalTokens,
                  latencyMs,
                  endpoint: '/api/ai/stream',
                },
              });

              const doneData = JSON.stringify({
                type: 'done',
                conversationId: convId,
                usage: totalUsage,
              });
              controller.enqueue(encoder.encode(`data: ${doneData}\n\n`));
            } else if (chunk.type === 'error') {
              const errData = JSON.stringify({ type: 'error', error: chunk.content });
              controller.enqueue(encoder.encode(`data: ${errData}\n\n`));
            }
          }

          controller.close();
        } catch (err: unknown) {
          const errData = JSON.stringify({
            type: 'error',
            error: err instanceof Error ? err.message : 'Stream error',
          });
          controller.enqueue(encoder.encode(`data: ${errData}\n\n`));
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive',
      },
    });
  } catch (err: unknown) {
    console.error('Stream error:', err);
    return error('Failed to start stream', 500);
  }
}

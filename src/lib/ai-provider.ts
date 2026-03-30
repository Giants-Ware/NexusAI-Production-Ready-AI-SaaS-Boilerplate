import ZAI from 'z-ai-web-dev-sdk';

export interface AIMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

export interface AICompletionOptions {
  messages: AIMessage[];
  model?: string;
  temperature?: number;
  maxTokens?: number;
  systemPrompt?: string;
}

export interface AIStreamChunk {
  type: 'token' | 'done' | 'error';
  content: string;
  usage?: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
}

class AIService {
  private zai: ZAI | null = null;
  private initialized = false;

  private async getInstance(): Promise<ZAI> {
    if (!this.zai || !this.initialized) {
      this.zai = await ZAI.create();
      this.initialized = true;
    }
    return this.zai;
  }

  async chat(options: AICompletionOptions): Promise<{
    content: string;
    usage: { promptTokens: number; completionTokens: number; totalTokens: number };
  }> {
    const zai = await this.getInstance();

    const messages = [];
    if (options.systemPrompt) {
      messages.push({ role: 'assistant' as const, content: options.systemPrompt });
    }
    messages.push(...options.messages);

    const startTime = Date.now();
    const completion = await zai.chat.completions.create({
      messages,
      thinking: { type: 'disabled' },
    });

    const content = completion.choices[0]?.message?.content || '';
    const latencyMs = Date.now() - startTime;

    // Rough token estimation: ~4 chars per token
    const inputChars = messages.reduce((sum, m) => sum + m.content.length, 0);
    const outputChars = content.length;

    return {
      content,
      usage: {
        promptTokens: Math.ceil(inputChars / 4),
        completionTokens: Math.ceil(outputChars / 4),
        totalTokens: Math.ceil((inputChars + outputChars) / 4),
      },
    };
  }

  async *stream(options: AICompletionOptions): AsyncGenerator<AIStreamChunk> {
    const zai = await this.getInstance();

    const messages = [];
    if (options.systemPrompt) {
      messages.push({ role: 'assistant' as const, content: options.systemPrompt });
    }
    messages.push(...options.messages);

    try {
      const completion = await zai.chat.completions.create({
        messages,
        thinking: { type: 'disabled' },
      });

      const content = completion.choices[0]?.message?.content || '';

      // Simulate streaming by yielding content in chunks
      const words = content.split(' ');
      for (let i = 0; i < words.length; i++) {
        const chunk = i === 0 ? words[i] : ' ' + words[i];
        yield {
          type: 'token',
          content: chunk,
        };
        // Small delay to simulate streaming effect
        await new Promise(resolve => setTimeout(resolve, 20));
      }

      const inputChars = messages.reduce((sum, m) => sum + m.content.length, 0);
      const outputChars = content.length;

      yield {
        type: 'done',
        content: '',
        usage: {
          promptTokens: Math.ceil(inputChars / 4),
          completionTokens: Math.ceil(outputChars / 4),
          totalTokens: Math.ceil((inputChars + outputChars) / 4),
        },
      };
    } catch (err: unknown) {
      yield {
        type: 'error',
        content: err instanceof Error ? err.message : 'Unknown error occurred',
      };
    }
  }
}

// Singleton
let aiServiceInstance: AIService | null = null;

export function getAIService(): AIService {
  if (!aiServiceInstance) {
    aiServiceInstance = new AIService();
  }
  return aiServiceInstance;
}

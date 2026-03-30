import { authenticateRequest } from '@/lib/auth-guard';
import { db } from '@/lib/db';
import { success, error } from '@/lib/api-response';
import { tokenize } from '@/lib/context-engine';

export async function POST(request: Request) {
  try {
    const auth = await authenticateRequest(request);
    if (auth instanceof Response) return auth;

    const body = (await request.json()) as {
      message: string;
      projectId: string;
      conversationId?: string;
      systemPrompt?: string;
      fileId?: string; // optional: focus on a specific file
    };

    const { message, projectId, conversationId, systemPrompt, fileId } = body;

    if (!message?.trim()) {
      return error('Message is required');
    }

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

    if (project.status !== 'READY') {
      return error('Project is still being processed', 400, 'NOT_READY');
    }

    // Retrieve relevant chunks using cosine similarity
    const queryTokens = tokenize(message);

    // If a specific file is requested, get its chunks directly
    let relevantChunks: { content: string; filePath: string; startLine: number; endLine: number; filename: string; language: string | null; score: number }[] = [];

    if (fileId) {
      const fileChunks = await db.codeChunk.findMany({
        where: { fileId, projectId },
        select: {
          content: true,
          startLine: true,
          endLine: true,
          file: { select: { path: true, filename: true, language: true } },
        },
        orderBy: { startLine: 'asc' },
        take: 10,
      });

      relevantChunks = fileChunks.map((c) => ({
        content: c.content,
        filePath: c.file.path,
        startLine: c.startLine,
        endLine: c.endLine,
        filename: c.file.filename,
        language: c.file.language,
        score: 1.0,
      }));

      // Also get the full file content for context
      const fullFile = await db.projectFile.findUnique({
        where: { id: fileId, projectId },
        select: { content: true, path: true },
      });

      if (fullFile && fullFile.content) {
        relevantChunks.unshift({
          content: fullFile.content.length > 3000
            ? fullFile.content.substring(0, 3000) + '\n... (truncated)'
            : fullFile.content,
          filePath: fullFile.path,
          startLine: 1,
          endLine: fullFile.content.split('\n').length,
          filename: fullFile.path.split('/').pop() || 'file',
          language: null,
          score: 2.0,
        });
      }
    } else {
      // Search across all chunks in the project
      const allChunks = await db.codeChunk.findMany({
        where: { projectId },
        select: {
          id: true,
          content: true,
          startLine: true,
          endLine: true,
          tokenStr: true,
          file: { select: { path: true, filename: true, language: true } },
        },
      });

      // Score each chunk using cosine similarity
      const queryFreq = new Map<string, number>();
      for (const t of queryTokens) {
        queryFreq.set(t, (queryFreq.get(t) || 0) + 1);
      }

      const scored = allChunks.map((chunk) => {
        const chunkTokens = chunk.tokenStr.split(' ');
        const chunkFreq = new Map<string, number>();
        for (const t of chunkTokens) {
          chunkFreq.set(t, (chunkFreq.get(t) || 0) + 1);
        }

        let dotProduct = 0;
        let magA = 0;
        let magB = 0;

        for (const [word, countA] of queryFreq) {
          const countB = chunkFreq.get(word) || 0;
          dotProduct += countA * countB;
          magA += countA * countA;
        }
        for (const countB of chunkFreq.values()) {
          magB += countB * countB;
        }

        const score = (magA > 0 && magB > 0)
          ? dotProduct / (Math.sqrt(magA) * Math.sqrt(magB))
          : 0;

        return {
          id: chunk.id,
          content: chunk.content,
          filePath: chunk.file.path,
          filename: chunk.file.filename,
          language: chunk.file.language,
          startLine: chunk.startLine,
          endLine: chunk.endLine,
          score,
        };
      });

      scored.sort((a, b) => b.score - a.score);
      relevantChunks = scored.slice(0, 8).filter(c => c.score > 0.05);
    }

    if (relevantChunks.length === 0) {
      return error('No relevant code found for your query. Try rephrasing or uploading more files.', 404, 'NO_RESULTS');
    }

    // Build context string for the AI
    const contextBlocks = relevantChunks.map((chunk) => {
      return `--- File: ${chunk.filePath} (Lines ${chunk.startLine}-${chunk.endLine}) ---\n\`\`\`\n${chunk.content}\n\`\`\``;
    });

    const contextString = contextBlocks.join('\n\n');

    // Build the system prompt with context
    const contextSystemPrompt = `You are an expert code analysis assistant. You have access to the following code from the user's project.

PROJECT: ${project.name}
FILES: ${relevantChunks.map(c => c.filePath).join(', ')}

RELEVANT CODE CONTEXT:
${contextString}

INSTRUCTIONS:
- Answer questions about the code accurately
- Reference specific files and line numbers when relevant
- If asked to explain, provide clear, detailed explanations
- If asked to fix bugs, suggest specific code changes
- If asked about architecture, analyze the code structure
- Always ground your answers in the provided code context
- If the context doesn't contain enough information, say so clearly`;

    const finalSystemPrompt = systemPrompt
      ? `${systemPrompt}\n\n${contextSystemPrompt}`
      : contextSystemPrompt;

    // Save the context-augmented user message
    return success({
      systemPrompt: finalSystemPrompt,
      contextChunks: relevantChunks.map(c => ({
        filePath: c.filePath,
        filename: c.filename,
        language: c.language,
        startLine: c.startLine,
        endLine: c.endLine,
        score: c.score,
      })),
      conversationId,
      projectId,
      message,
    });
  } catch (err: unknown) {
    console.error('Context chat error:', err);
    return error('Failed to process context query', 500);
  }
}

import { authenticateRequest } from '@/lib/auth-guard';
import { db } from '@/lib/db';
import { success, error } from '@/lib/api-response';
import { extractZip, chunkFile, tokenize } from '@/lib/context-engine';

export async function POST(request: Request) {
  try {
    const auth = await authenticateRequest(request);
    if (auth instanceof Response) return auth;

    const formData = await request.formData();
    const file = formData.get('file') as File | null;
    const name = (formData.get('name') as string) || 'Untitled Project';

    if (!file) {
      return error('No file provided');
    }

    if (!file.name.endsWith('.zip')) {
      return error('Only ZIP files are supported');
    }

    if (file.size > 20 * 1024 * 1024) {
      return error('ZIP file must be less than 20MB');
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const { files, totalSize, skippedCount } = extractZip(buffer);

    if (files.length === 0) {
      return error('No supported code files found in the ZIP', 400, 'NO_FILES');
    }

    // Create project
    const project = await db.project.create({
      data: {
        userId: auth.userId,
        name,
        status: 'PROCESSING',
        fileCount: 0,
        totalSize,
        chunkCount: 0,
      },
    });

    // Create file records and chunks in batch
    let totalChunks = 0;

    for (const extractedFile of files) {
      const fileRecord = await db.projectFile.create({
        data: {
          projectId: project.id,
          userId: auth.userId,
          path: extractedFile.path,
          filename: extractedFile.filename,
          extension: extractedFile.extension,
          language: extractedFile.language,
          size: extractedFile.size,
          lineCount: extractedFile.lineCount,
          content: extractedFile.content,
        },
      });

      // Chunk the file
      const chunks = chunkFile(extractedFile);

      if (chunks.length > 0) {
        const chunkData = chunks.map((chunk) => ({
          projectId: project.id,
          fileId: fileRecord.id,
          userId: auth.userId,
          content: chunk.content,
          startLine: chunk.startLine,
          endLine: chunk.endLine,
          tokenStr: chunk.tokens.join(' '),
        }));

        await db.codeChunk.createMany({ data: chunkData });
        totalChunks += chunks.length;
      }
    }

    // Update project with final counts
    await db.project.update({
      where: { id: project.id },
      data: {
        fileCount: files.length,
        chunkCount: totalChunks,
        status: 'READY',
      },
    });

    // Track usage
    await db.subscription.update({
      where: { userId: auth.userId },
      data: { requestsUsed: { increment: 1 } },
    });

    return success({
      project: {
        id: project.id,
        name: project.name,
        status: 'READY',
        fileCount: files.length,
        chunkCount: totalChunks,
        totalSize,
        skippedCount,
        createdAt: project.createdAt,
      },
    }, 'Project uploaded and processed successfully', 201);
  } catch (err: unknown) {
    console.error('Context upload error:', err);
    return error('Failed to process project', 500);
  }
}

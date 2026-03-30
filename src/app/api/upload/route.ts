import { authenticateRequest } from '@/lib/auth-guard';
import { db } from '@/lib/db';
import { success, error } from '@/lib/api-response';
import { writeFile, mkdir } from 'fs/promises';
import { join } from 'path';
import { nanoid } from 'crypto';

export async function POST(request: Request) {
  try {
    const auth = await authenticateRequest(request);
    if (auth instanceof Response) return auth;

    const formData = await request.formData();
    const file = formData.get('file') as File | null;

    if (!file) {
      return error('No file provided');
    }

    const allowedTypes = [
      'application/pdf',
      'image/png',
      'image/jpeg',
      'image/gif',
      'image/webp',
      'text/plain',
      'text/markdown',
      'application/json',
      'text/csv',
    ];

    if (!allowedTypes.includes(file.type)) {
      return error(`File type ${file.type} not allowed`);
    }

    if (file.size > 10 * 1024 * 1024) {
      return error('File size must be less than 10MB');
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    const ext = file.name.split('.').pop() || 'bin';
    const filename = `${nanoid(16)}.${ext}`;
    const orgId = formData.get('organizationId') as string | null;

    const uploadDir = join(process.cwd(), 'upload');
    await mkdir(uploadDir, { recursive: true });
    const filepath = join(uploadDir, filename);

    await writeFile(filepath, buffer);

    const uploadedFile = await db.uploadedFile.create({
      data: {
        userId: auth.userId,
        organizationId: orgId || null,
        filename,
        originalName: file.name,
        filepath: `upload/${filename}`,
        mimetype: file.type,
        size: file.size,
      },
    });

    return success(uploadedFile, 'File uploaded successfully', 201);
  } catch (err: unknown) {
    console.error('Upload error:', err);
    return error('Failed to upload file', 500);
  }
}

export type ApiSuccessResponse<T = unknown> = {
  success: true;
  data: T;
  message?: string;
};

export type ApiErrorResponse = {
  success: false;
  error: string;
  code?: string;
};

export function success<T>(data: T, message?: string, status = 200): Response {
  return Response.json({ success: true, data, message } as ApiSuccessResponse<T>, { status });
}

export function error(message: string, status = 400, code?: string): Response {
  return Response.json({ success: false, error: message, code } as ApiErrorResponse, { status });
}

export function unauthorized(message = 'Unauthorized'): Response {
  return error(message, 401, 'UNAUTHORIZED');
}

export function forbidden(message = 'Forbidden'): Response {
  return error(message, 403, 'FORBIDDEN');
}

export function notFound(message = 'Not found'): Response {
  return error(message, 404, 'NOT_FOUND');
}

export function rateLimited(message = 'Rate limit exceeded'): Response {
  return error(message, 429, 'RATE_LIMITED');
}

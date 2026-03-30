import { useAuthStore } from '@/store/auth-store';

export async function apiFetch<T = unknown>(
  url: string,
  options: RequestInit = {}
): Promise<{ data: T | null; error: string | null; status: number }> {
  const { accessToken, refreshToken, refreshAuth } = useAuthStore.getState();

  const makeRequest = async (token: string | null) => {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(options.headers as Record<string, string>),
    };

    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const res = await fetch(url, {
      ...options,
      headers,
    });

    if (res.status === 401 && refreshToken) {
      await refreshAuth();
      const newToken = useAuthStore.getState().accessToken;
      if (newToken) {
        headers['Authorization'] = `Bearer ${newToken}`;
        const retryRes = await fetch(url, { ...options, headers });
        const data = await retryRes.json();
        return { data: data.data || null, error: data.error || null, status: retryRes.status };
      }
    }

    const data = await res.json();
    return { data: data.data || null, error: data.error || null, status: res.status };
  };

  try {
    return await makeRequest(accessToken);
  } catch (err: unknown) {
    return {
      data: null,
      error: err instanceof Error ? err.message : 'Network error',
      status: 0,
    };
  }
}

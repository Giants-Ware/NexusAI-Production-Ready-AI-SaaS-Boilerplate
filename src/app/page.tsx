'use client';

import { useEffect, useRef, useCallback, useSyncExternalStore } from 'react';
import { useAuthStore } from '@/store/auth-store';
import { useUIStore } from '@/store/ui-store';
import { AuthPage } from '@/components/auth/auth-page';
import { AppLayout } from '@/components/layout/app-layout';
import { Toaster } from '@/components/ui/sonner';

const emptySubscribe = () => () => {};
function useIsMounted() {
  return useSyncExternalStore(emptySubscribe, () => true, () => false);
}

function ToastContainer() {
  const { toasts, removeToast } = useUIStore();
  return (
    <div className="fixed top-4 right-4 z-50 flex flex-col gap-2 max-w-sm">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`rounded-lg border px-4 py-3 shadow-lg backdrop-blur-sm animate-in slide-in-from-right fade-in duration-300 cursor-pointer ${
            toast.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-500'
              : toast.type === 'error'
              ? 'bg-destructive/10 border-destructive/30 text-destructive'
              : toast.type === 'warning'
              ? 'bg-amber-500/10 border-amber-500/30 text-amber-500'
              : 'bg-card border-border'
          }`}
          onClick={() => removeToast(toast.id)}
        >
          <div className="flex items-start gap-2">
            <p className="text-sm font-medium">{toast.title}</p>
          </div>
          {toast.description && (
            <p className="text-xs mt-0.5 opacity-70">{toast.description}</p>
          )}
        </div>
      ))}
    </div>
  );
}

export default function Home() {
  const { isAuthenticated, accessToken, refreshAuth } = useAuthStore();
  const mounted = useIsMounted();
  const initializedRef = useRef(false);

  useEffect(() => {
    if (initializedRef.current) return;
    initializedRef.current = true;
    document.documentElement.classList.add('dark');
    if (accessToken) {
      refreshAuth();
    }
  }, [accessToken, refreshAuth]);

  if (!mounted) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 border-2 border-emerald-500/30 border-t-emerald-500 rounded-full animate-spin" />
          <span className="text-sm text-muted-foreground">Loading NexusAI...</span>
        </div>
      </div>
    );
  }

  return (
    <>
      <ToastContainer />
      <Toaster />
      {isAuthenticated ? <AppLayout /> : <AuthPage />}
    </>
  );
}

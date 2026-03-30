'use client';

import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Crown, Zap, MessageSquare, CreditCard, Check, X, TrendingUp,
  ArrowUpRight, Sparkles, Shield, Bot
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Progress } from '@/components/ui/progress';
import { Separator } from '@/components/ui/separator';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useAuthStore } from '@/store/auth-store';
import { useUIStore } from '@/store/ui-store';
import { apiFetch } from '@/lib/api';
import type { Subscription, PlanType } from '@/types';

const PLAN_FEATURES: Record<PlanType, { name: string; price: string; requests: number; tokens: number; features: string[] }> = {
  FREE: {
    name: 'Free',
    price: '$0',
    requests: 50,
    tokens: 100000,
    features: [
      '50 AI requests / month',
      '100K tokens / month',
      '1 organization',
      'Basic models',
      'Community support',
    ],
  },
  PRO: {
    name: 'Pro',
    price: '$29',
    requests: 1000,
    tokens: 5000000,
    features: [
      '1,000 AI requests / month',
      '5M tokens / month',
      'Unlimited organizations',
      'All models including Pro',
      'Priority support',
      'Advanced analytics',
      'API access',
    ],
  },
};

export function BillingPage() {
  const { user } = useAuthStore();
  const { addToast } = useUIStore();
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [usageData, setUsageData] = useState<{
    totalTokens: number;
    totalRequests: number;
    averageLatency: number;
    byDay: { date: string; tokens: number; requests: number }[];
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [upgrading, setUpgrading] = useState(false);

  useEffect(() => {
    const fetch = async () => {
      setLoading(true);
      const [subRes, usageRes] = await Promise.all([
        apiFetch('/api/billing/subscription'),
        apiFetch('/api/billing/usage?days=30'),
      ]);
      if (subRes.data) setSubscription(subRes.data as Subscription);
      if (usageRes.data) setUsageData(usageRes.data as typeof usageData);
      setLoading(false);
    };
    fetch();
  }, []);

  const changePlan = async (plan: PlanType) => {
    if (plan === subscription?.plan) return;
    setUpgrading(true);
    const { data, error: err } = await apiFetch('/api/billing/subscription', {
      method: 'PUT',
      body: JSON.stringify({ plan }),
    });
    if (err) {
      addToast({ type: 'error', title: 'Plan change failed', description: err });
    } else {
      addToast({ type: 'success', title: `Switched to ${plan} plan!` });
      if (data) setSubscription(data as Subscription);
    }
    setUpgrading(false);
  };

  const requestPct = subscription ? Math.round((subscription.requestsUsed / subscription.requestsLimit) * 100) : 0;
  const tokenPct = subscription ? Math.round((subscription.tokensUsed / subscription.tokensLimit) * 100) : 0;

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Billing & Usage</h1>
        <p className="text-sm text-muted-foreground mt-1">Manage your subscription and monitor usage</p>
      </div>

      {/* Usage Meters */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Card className="border-border/50">
          <CardContent className="p-5">
            <div className="flex items-center justify-between mb-3">
              <p className="text-sm font-medium">API Requests</p>
              <Badge variant="outline" className="text-[10px]">
                {loading ? '...' : `${subscription?.requestsUsed || 0} / ${subscription?.requestsLimit || 50}`}
              </Badge>
            </div>
            <Progress value={requestPct} className="h-2" />
            <p className="text-xs text-muted-foreground mt-2">
              {requestPct >= 80 ? '⚠️ Approaching limit' : `${100 - requestPct}% remaining this period`}
            </p>
          </CardContent>
        </Card>
        <Card className="border-border/50">
          <CardContent className="p-5">
            <div className="flex items-center justify-between mb-3">
              <p className="text-sm font-medium">Tokens Used</p>
              <Badge variant="outline" className="text-[10px]">
                {loading ? '...' : `${((subscription?.tokensUsed || 0) / 1000).toFixed(0)}K / ${((subscription?.tokensLimit || 100000) / 1000).toFixed(0)}K`}
              </Badge>
            </div>
            <Progress value={tokenPct} className="h-2" />
            <p className="text-xs text-muted-foreground mt-2">
              {tokenPct >= 80 ? '⚠️ Approaching limit' : `${100 - tokenPct}% remaining this period`}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Plan Selection */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {(['FREE', 'PRO'] as PlanType[]).map((plan) => {
          const isCurrent = subscription?.plan === plan;
          const planInfo = PLAN_FEATURES[plan];
          return (
            <motion.div key={plan} whileHover={{ y: -2 }}>
              <Card className={`border-2 transition-colors ${isCurrent ? 'border-emerald-500' : 'border-border/50'}`}>
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Crown className={`h-5 w-5 ${plan === 'PRO' ? 'text-emerald-500' : 'text-muted-foreground'}`} />
                      <CardTitle className="text-lg">{planInfo.name}</CardTitle>
                    </div>
                    {isCurrent && <Badge className="bg-emerald-500 text-white text-[10px]">Current</Badge>}
                  </div>
                  <CardDescription className="text-3xl font-bold text-foreground">
                    {planInfo.price}
                    <span className="text-sm font-normal text-muted-foreground">/month</span>
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  {planInfo.features.map((f) => (
                    <div key={f} className="flex items-center gap-2 text-sm">
                      <Check className="h-4 w-4 text-emerald-500 flex-shrink-0" />
                      <span>{f}</span>
                    </div>
                  ))}
                </CardContent>
                <CardFooter>
                  <Button
                    className={`w-full ${isCurrent ? '' : 'bg-emerald-600 hover:bg-emerald-700 text-white'}`}
                    variant={isCurrent ? 'outline' : 'default'}
                    disabled={isCurrent || upgrading}
                    onClick={() => changePlan(plan)}
                  >
                    {isCurrent ? 'Current Plan' : `Upgrade to ${planInfo.name}`}
                  </Button>
                </CardFooter>
              </Card>
            </motion.div>
          );
        })}
      </div>

      {/* Usage History */}
      <Card className="border-border/50">
        <CardHeader>
          <CardTitle className="text-base">Usage History</CardTitle>
          <CardDescription>Token and request usage over the last 30 days</CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <Skeleton className="h-[200px]" />
          ) : (
            <div className="h-[200px] flex items-end gap-1">
              {usageData?.byDay.map((d, i) => {
                const max = Math.max(...(usageData?.byDay.map(r => r.tokens) || [1]));
                const h = Math.max(4, (d.tokens / max) * 100);
                return (
                  <div key={i} className="flex-1 flex flex-col items-center gap-1">
                    <div
                      className="w-full rounded-sm bg-emerald-500/60 hover:bg-emerald-500 transition-colors cursor-pointer"
                      style={{ height: `${h}%` }}
                      title={`${d.date}: ${d.tokens} tokens, ${d.requests} requests`}
                    />
                    <span className="text-[8px] text-muted-foreground hidden lg:block">
                      {d.date.slice(8)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

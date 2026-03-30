'use client';

import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  MessageSquare, Zap, Clock, Crown, ArrowRight, TrendingUp,
  Activity, Sparkles, BarChart3, Bot, FileText
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuthStore } from '@/store/auth-store';
import { useUIStore } from '@/store/ui-store';
import { apiFetch } from '@/lib/api';
import type { Conversation, Subscription } from '@/types';
import {
  Area, AreaChart, ResponsiveContainer, XAxis, YAxis, Tooltip, CartesianGrid,
} from 'recharts';

function StatCard({
  title, value, subtitle, icon: Icon, trend,
}: {
  title: string;
  value: string | number;
  subtitle: string;
  icon: React.ElementType;
  trend?: string;
}) {
  return (
    <Card className="border-border/50">
      <CardContent className="p-5">
        <div className="flex items-start justify-between">
          <div className="space-y-1">
            <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide">{title}</p>
            <p className="text-2xl font-bold">{value}</p>
            <p className="text-xs text-muted-foreground">{subtitle}</p>
          </div>
          <div className="w-10 h-10 rounded-lg bg-emerald-500/10 flex items-center justify-center">
            <Icon className="h-5 w-5 text-emerald-500" />
          </div>
        </div>
        {trend && (
          <div className="mt-3 flex items-center gap-1 text-xs text-emerald-500">
            <TrendingUp className="h-3 w-3" />
            <span>{trend}</span>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function DashboardPage() {
  const { user } = useAuthStore();
  const { navigate } = useUIStore();
  const [loading, setLoading] = useState(true);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [usageData, setUsageData] = useState<{
    totalTokens: number;
    totalRequests: number;
    averageLatency: number;
    byDay: { date: string; tokens: number; requests: number }[];
  } | null>(null);
  const [subscription, setSubscription] = useState<Subscription | null>(null);

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      const [convsRes, usageRes, subRes] = await Promise.all([
        apiFetch('/api/ai/conversations?limit=5'),
        apiFetch('/api/billing/usage?days=30'),
        apiFetch('/api/billing/subscription'),
      ]);
      if (convsRes.data) {
        const d = convsRes.data as { conversations: Conversation[] };
        setConversations(d.conversations);
      }
      if (usageRes.data) {
        setUsageData(usageRes.data as typeof usageData);
      }
      if (subRes.data) {
        setSubscription(subRes.data as Subscription);
      }
      setLoading(false);
    };
    fetchData();
  }, []);

  const stats = [
    {
      title: 'Total Requests',
      value: loading ? '...' : (usageData?.totalRequests || 0).toLocaleString(),
      subtitle: 'Last 30 days',
      icon: Activity,
      trend: '+12% from last month',
    },
    {
      title: 'Tokens Used',
      value: loading ? '...' : (usageData?.totalTokens || 0).toLocaleString(),
      subtitle: 'Last 30 days',
      icon: Zap,
    },
    {
      title: 'Avg Latency',
      value: loading ? '...' : `${usageData?.averageLatency || 0}ms`,
      subtitle: 'Response time',
      icon: Clock,
    },
    {
      title: 'Current Plan',
      value: loading ? '...' : subscription?.plan || 'FREE',
      subtitle: subscription
        ? `${subscription.requestsUsed}/${subscription.requestsLimit} requests`
        : '50 requests/month',
      icon: Crown,
    },
  ];

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      {/* Welcome Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <motion.h1
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-2xl font-bold tracking-tight"
          >
            Welcome back, {user?.name || user?.email?.split('@')[0] || 'User'} 👋
          </motion.h1>
          <p className="text-sm text-muted-foreground mt-1">
            Here&apos;s what&apos;s happening with your AI workspace today.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => navigate('billing')}>
            <BarChart3 className="h-4 w-4 mr-2" />
            View Usage
          </Button>
          <Button
            size="sm"
            className="bg-emerald-600 hover:bg-emerald-700 text-white"
            onClick={() => navigate('chat')}
          >
            <Sparkles className="h-4 w-4 mr-2" />
            New Chat
          </Button>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat, i) => (
          <motion.div
            key={stat.title}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.05 }}
          >
            {loading ? (
              <Card><CardContent className="p-5"><Skeleton className="h-20" /></CardContent></Card>
            ) : (
              <StatCard {...stat} />
            )}
          </motion.div>
        ))}
      </div>

      {/* Charts and Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Usage Chart */}
        <Card className="lg:col-span-2 border-border/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold">Usage Overview</CardTitle>
            <CardDescription>Token usage over the last 30 days</CardDescription>
          </CardHeader>
          <CardContent className="pt-0">
            {loading ? (
              <Skeleton className="h-[250px]" />
            ) : (
              <ResponsiveContainer width="100%" height={250}>
                <AreaChart data={usageData?.byDay || []}>
                  <defs>
                    <linearGradient id="tokenGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis
                    dataKey="date"
                    tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }}
                    tickFormatter={(v) => new Date(v).toLocaleDateString('en', { month: 'short', day: 'numeric' })}
                  />
                  <YAxis tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'hsl(var(--card))',
                      border: '1px solid hsl(var(--border))',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="tokens"
                    stroke="#10b981"
                    fill="url(#tokenGradient)"
                    strokeWidth={2}
                    name="Tokens"
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* Quick Actions */}
        <Card className="border-border/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold">Quick Actions</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {[
              { label: 'Start AI Chat', desc: 'Begin a new conversation', page: 'chat' as const, icon: Bot },
              { label: 'Manage Orgs', desc: 'Organizations & teams', page: 'organizations' as const, icon: Activity },
              { label: 'Billing & Plan', desc: 'Upgrade or manage plan', page: 'billing' as const, icon: Crown },
              { label: 'Admin Panel', desc: 'System management', page: 'admin' as const, icon: FileText },
            ].map((action) => (
              <button
                key={action.label}
                onClick={() => navigate(action.page)}
                className="w-full flex items-center gap-3 p-3 rounded-lg hover:bg-muted transition-colors text-left group"
              >
                <div className="w-9 h-9 rounded-md bg-emerald-500/10 flex items-center justify-center group-hover:bg-emerald-500/20 transition-colors">
                  <action.icon className="h-4 w-4 text-emerald-500" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium">{action.label}</p>
                  <p className="text-xs text-muted-foreground">{action.desc}</p>
                </div>
                <ArrowRight className="h-4 w-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
              </button>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Recent Conversations */}
      <Card className="border-border/50">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-base font-semibold">Recent Conversations</CardTitle>
              <CardDescription>Your latest AI interactions</CardDescription>
            </div>
            <Button variant="ghost" size="sm" onClick={() => navigate('chat')}>
              View all <ArrowRight className="h-3.5 w-3.5 ml-1" />
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-14 rounded-lg" />
              ))}
            </div>
          ) : conversations.length === 0 ? (
            <div className="text-center py-8 text-sm text-muted-foreground">
              <MessageSquare className="h-8 w-8 mx-auto mb-2 text-muted-foreground/50" />
              <p>No conversations yet</p>
              <Button
                variant="link"
                size="sm"
                onClick={() => navigate('chat')}
                className="text-emerald-500"
              >
                Start your first chat
              </Button>
            </div>
          ) : (
            <div className="space-y-2">
              {conversations.map((conv) => (
                <button
                  key={conv.id}
                  onClick={() => navigate('chat')}
                  className="w-full flex items-center gap-3 p-3 rounded-lg hover:bg-muted transition-colors text-left"
                >
                  <div className="w-9 h-9 rounded-md bg-emerald-500/10 flex items-center justify-center flex-shrink-0">
                    <MessageSquare className="h-4 w-4 text-emerald-500" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{conv.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {new Date(conv.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                  <Badge variant="outline" className="text-[10px] flex-shrink-0">
                    {conv.model}
                  </Badge>
                </button>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

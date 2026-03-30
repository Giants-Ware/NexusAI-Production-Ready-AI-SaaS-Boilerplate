'use client';

import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Users, Building2, MessageSquare, Hash, Zap, Search, Shield,
  ArrowUpDown, MoreHorizontal, Eye, Trash2, Ban, Crown
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { useAuthStore } from '@/store/auth-store';
import { apiFetch } from '@/lib/api';

interface AdminStats {
  totalUsers: number;
  totalOrganizations: number;
  totalConversations: number;
  totalMessages: number;
  totalTokensUsed: number;
  averageLatency: number;
  planDistribution: { plan: string; count: number }[];
  requestsByDay: { date: string; count: number }[];
}

interface AdminUser {
  id: string;
  email: string;
  name: string | null;
  role: string;
  isVerified: boolean;
  createdAt: string;
  subscription: { plan: string; requestsUsed: number; tokensUsed: number } | null;
  _count: { conversations: number; usageRecords: number };
}

export function AdminPage() {
  const { user } = useAuthStore();
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  useEffect(() => {
    if (user?.role !== 'ADMIN') return;
    const fetch = async () => {
      setLoading(true);
      const [statsRes, usersRes] = await Promise.all([
        apiFetch('/api/admin/stats'),
        apiFetch(`/api/admin/users?page=${page}&limit=10&search=${search}`),
      ]);
      if (statsRes.data) setStats(statsRes.data as AdminStats);
      if (usersRes.data) {
        const d = usersRes.data as { users: AdminUser[]; pagination: { totalPages: number } };
        setUsers(d.users);
        setTotalPages(d.pagination.totalPages);
      }
      setLoading(false);
    };
    fetch();
  }, [page, search, user?.role]);

  if (user?.role !== 'ADMIN') {
    return (
      <div className="flex flex-col items-center justify-center h-[60vh] text-center p-6">
        <Shield className="h-16 w-16 text-muted-foreground/30 mb-4" />
        <h2 className="text-xl font-bold mb-2">Access Denied</h2>
        <p className="text-muted-foreground text-sm">You need admin privileges to access this page.</p>
      </div>
    );
  }

  const statCards = [
    { title: 'Total Users', value: stats?.totalUsers || 0, icon: Users, color: 'text-blue-500 bg-blue-500/10' },
    { title: 'Organizations', value: stats?.totalOrganizations || 0, icon: Building2, color: 'text-purple-500 bg-purple-500/10' },
    { title: 'Conversations', value: stats?.totalConversations || 0, icon: MessageSquare, color: 'text-emerald-500 bg-emerald-500/10' },
    { title: 'Messages', value: stats?.totalMessages || 0, icon: Hash, color: 'text-amber-500 bg-amber-500/10' },
    { title: 'Tokens Used', value: (stats?.totalTokensUsed || 0).toLocaleString(), icon: Zap, color: 'text-rose-500 bg-rose-500/10' },
    { title: 'Avg Latency', value: `${stats?.averageLatency || 0}ms`, icon: ArrowUpDown, color: 'text-cyan-500 bg-cyan-500/10' },
  ];

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Admin Dashboard</h1>
        <p className="text-sm text-muted-foreground mt-1">System overview and user management</p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {statCards.map((s, i) => (
          <motion.div key={s.title} initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }}>
            <Card className="border-border/50">
              <CardContent className="p-4">
                <div className="flex items-center justify-between mb-2">
                  <div className={`w-8 h-8 rounded-md flex items-center justify-center ${s.color}`}>
                    <s.icon className="h-4 w-4" />
                  </div>
                </div>
                <p className="text-xl font-bold">{loading ? '...' : s.value}</p>
                <p className="text-[10px] text-muted-foreground mt-0.5">{s.title}</p>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>

      {/* Plan Distribution + Requests */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="border-border/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Plan Distribution</CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <Skeleton className="h-40" />
            ) : (
              <div className="space-y-4">
                {stats?.planDistribution.map((p) => {
                  const total = stats.planDistribution.reduce((s, d) => s + d.count, 0);
                  const pct = total > 0 ? Math.round((p.count / total) * 100) : 0;
                  return (
                    <div key={p.plan}>
                      <div className="flex items-center justify-between text-sm mb-1">
                        <span className="font-medium flex items-center gap-1.5">
                          <Crown className="h-3.5 w-3.5 text-emerald-500" />
                          {p.plan}
                        </span>
                        <span className="text-muted-foreground">{p.count} ({pct}%)</span>
                      </div>
                      <div className="h-2 rounded-full bg-muted overflow-hidden">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${pct}%` }}
                          transition={{ duration: 0.5 }}
                          className="h-full rounded-full bg-emerald-500"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2 border-border/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Requests Over Time</CardTitle>
            <CardDescription>Last 30 days</CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <Skeleton className="h-[200px]" />
            ) : (
              <div className="h-[200px] flex items-end gap-1">
                {stats?.requestsByDay.map((d, i) => {
                  const max = Math.max(...(stats?.requestsByDay.map(r => r.count) || [1]));
                  const h = Math.max(4, (d.count / max) * 100);
                  return (
                    <div key={i} className="flex-1 flex flex-col items-center gap-1" title={`${d.date}: ${d.count} requests`}>
                      <div
                        className="w-full rounded-sm bg-emerald-500/80 hover:bg-emerald-500 transition-colors cursor-pointer"
                        style={{ height: `${h}%` }}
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

      {/* Users Table */}
      <Card className="border-border/50">
        <CardHeader className="pb-2">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <CardTitle className="text-base">User Management</CardTitle>
              <CardDescription>Manage registered users</CardDescription>
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                placeholder="Search users..."
                className="pl-8 h-8 text-xs"
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="text-xs">User</TableHead>
                <TableHead className="text-xs">Role</TableHead>
                <TableHead className="text-xs">Plan</TableHead>
                <TableHead className="text-xs hidden sm:table-cell">Requests</TableHead>
                <TableHead className="text-xs hidden md:table-cell">Joined</TableHead>
                <TableHead className="text-xs w-10"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <TableRow key={i}><TableCell colSpan={6}><Skeleton className="h-10" /></TableCell></TableRow>
                ))
              ) : users.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-8 text-sm text-muted-foreground">
                    No users found
                  </TableCell>
                </TableRow>
              ) : (
                users.map((u) => (
                  <TableRow key={u.id}>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Avatar className="h-7 w-7">
                          <AvatarFallback className="text-xs bg-emerald-500/10 text-emerald-500">
                            {(u.name || u.email)[0].toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0">
                          <p className="text-xs font-medium truncate">{u.name || u.email.split('@')[0]}</p>
                          <p className="text-[10px] text-muted-foreground truncate">{u.email}</p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant={u.role === 'ADMIN' ? 'default' : 'outline'} className="text-[10px]">
                        {u.role}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="text-[10px]">
                        {u.subscription?.plan || 'FREE'}
                      </Badge>
                    </TableCell>
                    <TableCell className="hidden sm:table-cell text-xs">
                      {u._count.conversations}
                    </TableCell>
                    <TableCell className="hidden md:table-cell text-xs text-muted-foreground">
                      {new Date(u.createdAt).toLocaleDateString()}
                    </TableCell>
                    <TableCell>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="sm" className="h-6 w-6 p-0">
                            <MoreHorizontal className="h-3.5 w-3.5" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem><Eye className="h-3.5 w-3.5 mr-2" />View Details</DropdownMenuItem>
                          <DropdownMenuItem className="text-destructive"><Ban className="h-3.5 w-3.5 mr-2" />Ban User</DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
          {totalPages > 1 && (
            <div className="flex items-center justify-between mt-4 pt-4 border-t border-border">
              <p className="text-xs text-muted-foreground">Page {page} of {totalPages}</p>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(p => p - 1)} className="h-7 text-xs">
                  Previous
                </Button>
                <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage(p => p + 1)} className="h-7 text-xs">
                  Next
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

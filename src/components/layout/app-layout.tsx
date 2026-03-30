'use client';

import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Brain, LayoutDashboard, MessageSquare, Users, CreditCard,
  Shield, Settings, LogOut, Moon, Sun, Monitor, ChevronLeft,
  ChevronRight, Bell, Sparkles
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Tooltip, TooltipContent, TooltipProvider, TooltipTrigger,
} from '@/components/ui/tooltip';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuSeparator, DropdownMenuTrigger, DropdownMenuLabel,
} from '@/components/ui/dropdown-menu';
import { useAuthStore } from '@/store/auth-store';
import { useUIStore } from '@/store/ui-store';
import { DashboardPage } from '@/components/dashboard/dashboard-page';
import { ChatPage } from '@/components/chat/chat-page';
import { AdminPage } from '@/components/admin/admin-page';
import { OrganizationsPage } from '@/components/organizations/organizations-page';
import { BillingPage } from '@/components/billing/billing-page';
import type { Page } from '@/types';

interface NavItem {
  label: string;
  page: Page;
  icon: React.ElementType;
  badge?: string;
  adminOnly?: boolean;
}

const navItems: NavItem[] = [
  { label: 'Dashboard', page: 'dashboard', icon: LayoutDashboard },
  { label: 'AI Chat', page: 'chat', icon: MessageSquare, badge: 'AI' },
  { label: 'Organizations', page: 'organizations', icon: Users },
  { label: 'Billing', page: 'billing', icon: CreditCard },
  { label: 'Admin Panel', page: 'admin', icon: Shield, adminOnly: true },
];

function Sidebar() {
  const { user } = useAuthStore();
  const { currentPage, navigate, theme, setTheme } = useUIStore();
  const [collapsed, setCollapsed] = useState(false);

  const filteredItems = navItems.filter(
    (item) => !item.adminOnly || user?.role === 'ADMIN'
  );

  return (
    <motion.aside
      initial={false}
      animate={{ width: collapsed ? 68 : 240 }}
      transition={{ duration: 0.2, ease: 'easeInOut' }}
      className="h-screen flex flex-col border-r border-border bg-card flex-shrink-0"
    >
      {/* Logo */}
      <div className="flex items-center gap-2.5 px-4 h-14 flex-shrink-0">
        <div className="w-8 h-8 rounded-lg bg-emerald-500 flex items-center justify-center flex-shrink-0">
          <Brain className="h-4.5 w-4.5 text-white" />
        </div>
        <AnimatePresence>
          {!collapsed && (
            <motion.span
              initial={{ opacity: 0, width: 0 }}
              animate={{ opacity: 1, width: 'auto' }}
              exit={{ opacity: 0, width: 0 }}
              className="font-bold text-lg whitespace-nowrap overflow-hidden"
            >
              NexusAI
            </motion.span>
          )}
        </AnimatePresence>
      </div>

      <Separator />

      {/* Navigation */}
      <ScrollArea className="flex-1 px-2 py-2">
        <nav className="space-y-1">
          {filteredItems.map((item) => {
            const isActive = currentPage === item.page;
            const Icon = item.icon;

            if (collapsed) {
              return (
                <TooltipProvider key={item.page} delayDuration={0}>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <button
                        onClick={() => navigate(item.page)}
                        className={`w-full flex items-center justify-center h-9 rounded-lg transition-colors ${
                          isActive
                            ? 'bg-emerald-500/10 text-emerald-500'
                            : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                        }`}
                      >
                        <Icon className="h-4.5 w-4.5" />
                      </button>
                    </TooltipTrigger>
                    <TooltipContent side="right" className="text-xs">
                      {item.label}
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              );
            }

            return (
              <button
                key={item.page}
                onClick={() => navigate(item.page)}
                className={`w-full flex items-center gap-2.5 px-3 h-9 rounded-lg transition-colors text-sm ${
                  isActive
                    ? 'bg-emerald-500/10 text-emerald-500 font-medium'
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                }`}
              >
                <Icon className="h-4.5 w-4.5 flex-shrink-0" />
                <span className="truncate">{item.label}</span>
                {item.badge && (
                  <Badge
                    variant="outline"
                    className="ml-auto text-[9px] px-1.5 py-0 text-emerald-500 border-emerald-500/30"
                  >
                    {item.badge}
                  </Badge>
                )}
              </button>
            );
          })}
        </nav>
      </ScrollArea>

      <Separator />

      {/* Bottom Section */}
      <div className="px-2 py-2 space-y-1">
        {collapsed ? (
          <TooltipProvider delayDuration={0}>
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  onClick={() => {
                    const next = theme === 'dark' ? 'light' : 'dark';
                    setTheme(next);
                  }}
                  className="w-full flex items-center justify-center h-9 rounded-lg text-muted-foreground hover:bg-muted transition-colors"
                >
                  {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                </button>
              </TooltipTrigger>
              <TooltipContent side="right" className="text-xs">
                Toggle theme
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        ) : (
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-muted/50">
            <Sun className="h-3.5 w-3.5 text-muted-foreground" />
            <button
              onClick={() => setTheme('light')}
              className={`flex-1 h-1.5 rounded-full transition-colors ${theme === 'light' ? 'bg-emerald-500' : 'bg-border'}`}
            />
            <Moon className="h-3.5 w-3.5 text-muted-foreground" />
            <button
              onClick={() => setTheme('dark')}
              className={`flex-1 h-1.5 rounded-full transition-colors ${theme === 'dark' ? 'bg-emerald-500' : 'bg-border'}`}
            />
          </div>
        )}

        <button
          onClick={() => setCollapsed(!collapsed)}
          className="w-full flex items-center justify-center h-8 rounded-lg text-muted-foreground hover:bg-muted transition-colors"
        >
          {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
        </button>
      </div>
    </motion.aside>
  );
}

function TopBar() {
  const { user, logout } = useAuthStore();
  const { currentPage, navigate, addToast } = useUIStore();

  const pageTitles: Record<Page, string> = {
    login: '',
    register: '',
    dashboard: 'Dashboard',
    chat: 'AI Chat',
    admin: 'Admin Panel',
    'admin-users': 'User Management',
    organizations: 'Organizations',
    billing: 'Billing & Usage',
    settings: 'Settings',
    'not-found': 'Not Found',
  };

  return (
    <header className="h-14 border-b border-border flex items-center justify-between px-6 flex-shrink-0 bg-background/95 backdrop-blur-sm">
      <div>
        <h1 className="text-sm font-semibold">{pageTitles[currentPage] || 'Dashboard'}</h1>
        <p className="text-[11px] text-muted-foreground">AI SaaS Platform</p>
      </div>
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="sm" className="h-8 w-8 p-0 relative">
          <Bell className="h-4 w-4" />
          <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-emerald-500" />
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="flex items-center gap-2.5 h-8 px-2 rounded-lg hover:bg-muted transition-colors">
              <Avatar className="h-7 w-7">
                <AvatarFallback className="text-[10px] bg-emerald-500/10 text-emerald-500 font-medium">
                  {user?.name?.[0] || user?.email?.[0]?.toUpperCase() || 'U'}
                </AvatarFallback>
              </Avatar>
              <div className="hidden sm:block text-left">
                <p className="text-xs font-medium leading-none">{user?.name || user?.email?.split('@')[0]}</p>
                <p className="text-[10px] text-muted-foreground mt-0.5">{user?.role}</p>
              </div>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel>
              <div className="flex flex-col">
                <span className="text-sm font-medium">{user?.name}</span>
                <span className="text-xs text-muted-foreground">{user?.email}</span>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => navigate('billing')}>
              <CreditCard className="h-4 w-4 mr-2" />
              Billing & Plan
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => navigate('settings')}>
              <Settings className="h-4 w-4 mr-2" />
              Settings
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={() => {
                logout();
                navigate('login');
                addToast({ type: 'info', title: 'Logged out' });
              }}
              className="text-destructive"
            >
              <LogOut className="h-4 w-4 mr-2" />
              Log out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}

function PageRenderer() {
  const { currentPage } = useUIStore();
  const { user } = useAuthStore();

  switch (currentPage) {
    case 'dashboard':
      return <DashboardPage />;
    case 'admin':
    case 'admin-users':
      return <AdminPage />;
    case 'organizations':
      return <OrganizationsPage />;
    case 'billing':
      return <BillingPage />;
    case 'settings':
      return (
        <div className="p-6 max-w-3xl mx-auto">
          <h1 className="text-2xl font-bold mb-2">Settings</h1>
          <p className="text-sm text-muted-foreground">Account settings and preferences</p>
          <Card className="mt-6 border-border/50">
            <CardHeader>
              <CardTitle className="text-base">Profile</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-4">
                <Avatar className="h-16 w-16">
                  <AvatarFallback className="text-xl bg-emerald-500/10 text-emerald-500">
                    {user?.name?.[0] || user?.email?.[0]?.toUpperCase() || 'U'}
                  </AvatarFallback>
                </Avatar>
                <div>
                  <p className="font-medium">{user?.name || 'No name set'}</p>
                  <p className="text-sm text-muted-foreground">{user?.email}</p>
                  <Badge variant="outline" className="mt-1 text-xs">{user?.role}</Badge>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      );
    default:
      return (
        <div className="flex flex-col items-center justify-center h-full text-center p-6">
          <Shield className="h-12 w-12 text-muted-foreground/30 mb-4" />
          <h2 className="text-xl font-bold">Page Not Found</h2>
          <p className="text-muted-foreground text-sm mt-2">The page you&apos;re looking for doesn&apos;t exist.</p>
        </div>
      );
  }
}

export function AppLayout() {
  const { currentPage } = useUIStore();
  const { isAuthenticated } = useAuthStore();

  // Chat page has its own full layout
  if (currentPage === 'chat') {
    return <ChatPage />;
  }

  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0">
        <TopBar />
        <main className="flex-1 overflow-y-auto bg-background">
          <PageRenderer />
        </main>
        <footer className="border-t border-border px-6 py-2 flex items-center justify-between flex-shrink-0 bg-background">
          <p className="text-[10px] text-muted-foreground">
            © 2025 NexusAI · Open Source AI SaaS Boilerplate
          </p>
          <p className="text-[10px] text-muted-foreground">
            v1.0.0 · Built with Next.js, React, TailwindCSS
          </p>
        </footer>
      </div>
    </div>
  );
}

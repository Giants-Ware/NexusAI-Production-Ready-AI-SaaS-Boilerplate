'use client';

import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Building2, Plus, Users, MessageSquare, Settings, Trash2,
  ChevronRight, Globe, Shield, UserPlus, X, ArrowLeft
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Skeleton } from '@/components/ui/skeleton';
import { Separator } from '@/components/ui/separator';
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger,
} from '@/components/ui/dialog';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { apiFetch } from '@/lib/api';
import { useUIStore } from '@/store/ui-store';
import type { OrgMember } from '@/types';

interface Org {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  logo: string | null;
  ownerId: string;
  memberRole: string;
  memberCount: number;
  conversationCount: number;
  createdAt: string;
  updatedAt: string;
}

interface OrgDetail extends Org {
  members: OrgMember[];
  _count: { conversations: number };
}

export function OrganizationsPage() {
  const { addToast } = useUIStore();
  const [organizations, setOrganizations] = useState<Org[]>([]);
  const [selectedOrg, setSelectedOrg] = useState<OrgDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [showDelete, setShowDelete] = useState<string | null>(null);
  const [createForm, setCreateForm] = useState({ name: '', description: '' });
  const [creating, setCreating] = useState(false);

  const fetchOrgs = async () => {
    const { data } = await apiFetch('/api/organizations');
    if (data) setOrganizations(data as Org[]);
    setLoading(false);
  };

  const fetchOrgDetail = async (id: string) => {
    const { data } = await apiFetch(`/api/organizations/${id}`);
    if (data) setSelectedOrg(data as OrgDetail);
  };

  useEffect(() => {
    const load = async () => {
      const { data } = await apiFetch('/api/organizations');
      if (data) setOrganizations(data as Org[]);
      setLoading(false);
    };
    load();
  }, []);

  const createOrg = async () => {
    if (!createForm.name.trim()) return;
    setCreating(true);
    const { data, error: err } = await apiFetch('/api/organizations', {
      method: 'POST',
      body: JSON.stringify(createForm),
    });
    if (err) {
      addToast({ type: 'error', title: 'Failed to create organization', description: err });
    } else {
      addToast({ type: 'success', title: 'Organization created!' });
      setShowCreate(false);
      setCreateForm({ name: '', description: '' });
      fetchOrgs();
    }
    setCreating(false);
  };

  const deleteOrg = async (id: string) => {
    const { error: err } = await apiFetch(`/api/organizations/${id}`, { method: 'DELETE' });
    if (err) {
      addToast({ type: 'error', title: 'Failed to delete', description: err });
    } else {
      addToast({ type: 'success', title: 'Organization deleted' });
      if (selectedOrg?.id === id) setSelectedOrg(null);
      fetchOrgs();
    }
    setShowDelete(null);
  };

  if (selectedOrg) {
    return (
      <div className="p-6 max-w-5xl mx-auto space-y-6">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={() => setSelectedOrg(null)} className="h-8 w-8 p-0">
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h1 className="text-xl font-bold">{selectedOrg.name}</h1>
            <p className="text-xs text-muted-foreground">@{selectedOrg.slug}</p>
          </div>
          <Badge variant="outline" className="text-xs ml-auto">{selectedOrg.memberRole}</Badge>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card className="border-border/50">
            <CardContent className="p-4 flex items-center gap-3">
              <Users className="h-5 w-5 text-emerald-500" />
              <div>
                <p className="text-lg font-bold">{selectedOrg.members.length}</p>
                <p className="text-xs text-muted-foreground">Members</p>
              </div>
            </CardContent>
          </Card>
          <Card className="border-border/50">
            <CardContent className="p-4 flex items-center gap-3">
              <MessageSquare className="h-5 w-5 text-emerald-500" />
              <div>
                <p className="text-lg font-bold">{selectedOrg._count.conversations}</p>
                <p className="text-xs text-muted-foreground">Conversations</p>
              </div>
            </CardContent>
          </Card>
          <Card className="border-border/50">
            <CardContent className="p-4 flex items-center gap-3">
              <Globe className="h-5 w-5 text-emerald-500" />
              <div>
                <p className="text-lg font-bold truncate">{selectedOrg.slug}</p>
                <p className="text-xs text-muted-foreground">Slug</p>
              </div>
            </CardContent>
          </Card>
        </div>

        <Card className="border-border/50">
          <CardHeader>
            <CardTitle className="text-base">Members</CardTitle>
            <CardDescription>Organization members and their roles</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {selectedOrg.members.map((member) => (
                <div key={member.id} className="flex items-center justify-between p-2 rounded-lg hover:bg-muted">
                  <div className="flex items-center gap-3">
                    <Avatar className="h-8 w-8">
                      <AvatarFallback className="text-xs bg-emerald-500/10 text-emerald-500">
                        {member.user.name?.[0] || member.user.email[0].toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <div>
                      <p className="text-sm font-medium">{member.user.name || member.user.email.split('@')[0]}</p>
                      <p className="text-xs text-muted-foreground">{member.user.email}</p>
                    </div>
                  </div>
                  <Badge variant={member.role === 'OWNER' ? 'default' : 'outline'} className="text-[10px]">
                    {member.role}
                  </Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Organizations</h1>
          <p className="text-sm text-muted-foreground mt-1">Manage your teams and workspaces</p>
        </div>
        <Dialog open={showCreate} onOpenChange={setShowCreate}>
          <DialogTrigger asChild>
            <Button size="sm" className="bg-emerald-600 hover:bg-emerald-700 text-white">
              <Plus className="h-4 w-4 mr-2" />
              New Organization
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create Organization</DialogTitle>
              <DialogDescription>Set up a new workspace for your team</DialogDescription>
            </DialogHeader>
            <div className="space-y-4 pt-2">
              <div className="space-y-2">
                <Label htmlFor="org-name">Name</Label>
                <Input
                  id="org-name"
                  placeholder="My Team"
                  value={createForm.name}
                  onChange={(e) => setCreateForm(f => ({ ...f, name: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="org-desc">Description (optional)</Label>
                <Textarea
                  id="org-desc"
                  placeholder="What is this organization about?"
                  value={createForm.description}
                  onChange={(e) => setCreateForm(f => ({ ...f, description: e.target.value }))}
                  rows={3}
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setShowCreate(false)}>Cancel</Button>
                <Button
                  onClick={createOrg}
                  disabled={creating || !createForm.name.trim()}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white"
                >
                  {creating ? 'Creating...' : 'Create'}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-36 rounded-xl" />)}
        </div>
      ) : organizations.length === 0 ? (
        <Card className="border-border/50">
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <Building2 className="h-12 w-12 text-muted-foreground/30 mb-4" />
            <h3 className="text-lg font-semibold mb-1">No organizations yet</h3>
            <p className="text-sm text-muted-foreground mb-4">Create your first organization to collaborate with your team.</p>
            <Button onClick={() => setShowCreate(true)} className="bg-emerald-600 hover:bg-emerald-700 text-white">
              <Plus className="h-4 w-4 mr-2" />
              Create Organization
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {organizations.map((org, i) => (
            <motion.div
              key={org.id}
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05 }}
            >
              <Card
                className="border-border/50 hover:border-emerald-500/30 transition-colors cursor-pointer group"
                onClick={() => fetchOrgDetail(org.id)}
              >
                <CardContent className="p-5">
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg bg-emerald-500/10 flex items-center justify-center">
                        <Building2 className="h-5 w-5 text-emerald-500" />
                      </div>
                      <div>
                        <h3 className="font-semibold text-sm group-hover:text-emerald-500 transition-colors">{org.name}</h3>
                        <p className="text-xs text-muted-foreground">@{org.slug}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <Badge variant={org.memberRole === 'OWNER' ? 'default' : 'outline'} className="text-[10px]">
                        {org.memberRole}
                      </Badge>
                      <ChevronRight className="h-4 w-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground line-clamp-2 mb-3">
                    {org.description || 'No description'}
                  </p>
                  <div className="flex items-center gap-4 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1"><Users className="h-3 w-3" />{org.memberCount}</span>
                    <span className="flex items-center gap-1"><MessageSquare className="h-3 w-3" />{org.conversationCount}</span>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>
      )}

      <AlertDialog open={!!showDelete} onOpenChange={() => setShowDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Organization</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. All data will be permanently deleted.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => showDelete && deleteOrg(showDelete)} className="bg-destructive text-white">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

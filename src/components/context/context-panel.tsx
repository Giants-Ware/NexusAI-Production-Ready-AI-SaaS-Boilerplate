'use client';

import { useState, useCallback } from 'react';
import { motion } from 'framer-motion';
import {
  FolderOpen, Trash2, Code2, Database, Layers,
  ToggleLeft, ToggleRight, Sparkles, FileArchive
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel,
  AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { useChatStore } from '@/store/chat-store';
import { useUIStore } from '@/store/ui-store';
import { apiFetch } from '@/lib/api';
import { ProjectUploadDialog } from './project-upload';
import { FileExplorer } from './file-explorer';
import type { Project, ProjectFile } from '@/types';

// ============================================================
// CHAT MODE TOGGLE
// ============================================================

export function ChatModeToggle() {
  const { chatMode, setChatMode, activeProject } = useChatStore();

  return (
    <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-muted/50 border border-border/50">
      <button
        onClick={() => setChatMode('general')}
        className={`flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium transition-all ${
          chatMode === 'general'
            ? 'bg-background text-foreground shadow-sm'
            : 'text-muted-foreground hover:text-foreground'
        }`}
      >
        <Sparkles className="h-3.5 w-3.5" />
        General
      </button>
      <button
        onClick={() => {
          if (!activeProject) {
            setChatMode('project');
          } else {
            setChatMode(chatMode === 'project' ? 'general' : 'project');
          }
        }}
        className={`flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium transition-all ${
          chatMode === 'project'
            ? 'bg-emerald-500 text-white shadow-sm'
            : 'text-muted-foreground hover:text-emerald-500'
        }`}
      >
        <Database className="h-3.5 w-3.5" />
        Project AI
        {activeProject && chatMode === 'project' && (
          <Badge variant="secondary" className="text-[8px] px-1 py-0 h-3 bg-white/20 text-white border-0 ml-1">
            {activeProject.name}
          </Badge>
        )}
      </button>
    </div>
  );
}

// ============================================================
// CONTEXT PANEL (sidebar for project context)
// ============================================================

export function ContextPanel({
  onExplainFile,
  onViewFile,
}: {
  onExplainFile: (file: ProjectFile) => void;
  onViewFile: (file: ProjectFile) => void;
}) {
  const { activeProject, isContextPanelOpen, removeProject, chatMode } = useChatStore();
  const [showDelete, setShowDelete] = useState(false);
  const { addToast } = useUIStore();

  const handleDelete = async () => {
    if (!activeProject) return;
    const { error: err } = await apiFetch(`/api/context/projects/${activeProject.id}`, { method: 'DELETE' });
    if (err) {
      addToast({ type: 'error', title: 'Failed to delete project', description: err });
    } else {
      addToast({ type: 'success', title: 'Project deleted' });
      removeProject(activeProject.id);
    }
    setShowDelete(false);
  };

  return (
    <div className={`h-full flex flex-col ${isContextPanelOpen && chatMode === 'project' ? '' : 'hidden'}`}>
      {/* Panel Header */}
      <div className="px-3 py-2 border-b border-border flex items-center justify-between flex-shrink-0">
        <div className="flex items-center gap-2">
          <Database className="h-4 w-4 text-emerald-500" />
          <span className="text-xs font-semibold">Project Context</span>
        </div>
        <div className="flex items-center gap-1">
          <ProjectUploadDialog />
          {activeProject && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowDelete(true)}
              className="h-7 w-7 p-0 text-muted-foreground hover:text-destructive"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>
      </div>

      {/* File Explorer */}
      <div className="flex-1 min-h-0">
        <FileExplorer onExplainFile={onExplainFile} onViewFile={onViewFile} />
      </div>

      {/* Project Stats Footer */}
      {activeProject && (
        <div className="px-3 py-2 border-t border-border flex-shrink-0">
          <div className="grid grid-cols-3 gap-2 text-center">
            <div>
              <p className="text-sm font-bold text-emerald-500">{activeProject.fileCount}</p>
              <p className="text-[9px] text-muted-foreground">Files</p>
            </div>
            <div>
              <p className="text-sm font-bold text-emerald-500">{activeProject.chunkCount}</p>
              <p className="text-[9px] text-muted-foreground">Chunks</p>
            </div>
            <div>
              <p className="text-sm font-bold text-emerald-500">{(activeProject.totalSize / 1024).toFixed(0)}K</p>
              <p className="text-[9px] text-muted-foreground">Size</p>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation */}
      <AlertDialog open={showDelete} onOpenChange={setShowDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Project</AlertDialogTitle>
            <AlertDialogDescription>
              Remove &quot;{activeProject?.name}&quot; and all its indexed data? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-white">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

// ============================================================
// PROJECT SELECTOR (when no project is active)
// ============================================================

export function ProjectSelector() {
  const { activeProject, setActiveProject, setProjectFiles, chatMode, setChatMode } = useChatStore();
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchProjects = useCallback(async () => {
    setLoading(true);
    const { data } = await apiFetch('/api/context/projects');
    if (data) setProjects(data as Project[]);
    setLoading(false);
  }, []);

  const selectProject = async (project: Project) => {
    setActiveProject(project);
    const { data } = await apiFetch(`/api/context/files?projectId=${project.id}`);
    if (data) {
      const d = data as { files: ProjectFile[] };
      setProjectFiles(d.files);
    }
    setChatMode('project');
  };

  if (activeProject || chatMode !== 'project') return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="p-4"
    >
      <div className="text-center mb-4">
        <div className="w-14 h-14 rounded-2xl bg-emerald-500/10 flex items-center justify-center mx-auto mb-3">
          <Database className="h-7 w-7 text-emerald-500" />
        </div>
        <h3 className="text-lg font-bold">Project-Aware AI</h3>
        <p className="text-sm text-muted-foreground mt-1">
          Select an existing project or upload a new one
        </p>
      </div>

      <div className="space-y-3 max-w-sm mx-auto">
        {projects.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs font-medium text-muted-foreground">Your Projects</p>
            {projects.map((project) => (
              <button
                key={project.id}
                onClick={() => selectProject(project)}
                className="w-full flex items-center gap-3 p-3 rounded-lg border border-border hover:border-emerald-500/30 hover:bg-emerald-500/5 transition-all text-left group"
              >
                <div className="w-10 h-10 rounded-lg bg-emerald-500/10 flex items-center justify-center flex-shrink-0 group-hover:bg-emerald-500/20 transition-colors">
                  <Code2 className="h-5 w-5 text-emerald-500" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium">{project.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {project.fileCount} files · {project.chunkCount} chunks
                  </p>
                </div>
                <Badge
                  variant="outline"
                  className={`text-[9px] flex-shrink-0 ${
                    project.status === 'READY'
                      ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-500'
                      : 'bg-amber-500/10 border-amber-500/30 text-amber-500'
                  }`}
                >
                  {project.status}
                </Badge>
              </button>
            ))}
          </div>
        )}

        <div className="flex items-center gap-3 pt-2">
          <Separator className="flex-1" />
          <span className="text-[10px] text-muted-foreground">OR</span>
          <Separator className="flex-1" />
        </div>

        <ProjectUploadDialog />
      </div>
    </motion.div>
  );
}

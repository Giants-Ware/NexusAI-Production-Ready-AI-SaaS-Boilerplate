'use client';

import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useUIStore } from '@/store/ui-store';
import { apiFetch } from '@/lib/api';
import type { Project, ProjectFile, FileTreeNode } from '@/types';
import {
  Upload,
  FileCode,
  FolderOpen,
  Folder,
  Trash2,
  X,
  ChevronRight,
  ChevronDown,
  Search,
  Bot,
  Loader2,
  Sparkles,
  File,
  FolderPlus,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

interface ContextPanelProps {
  projectId: string | null;
  onProjectSelect: (projectId: string | null) => void;
  onExplainFile: (fileId: string, filename: string) => void;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}

function statusColor(status: Project['status']): string {
  switch (status) {
    case 'READY':
      return 'text-emerald-500 border-emerald-500/30';
    case 'PROCESSING':
      return 'text-amber-500 border-amber-500/30';
    case 'ERROR':
      return 'text-red-500 border-red-500/30';
    default:
      return '';
  }
}

function statusLabel(status: Project['status']): string {
  switch (status) {
    case 'READY':
      return 'Ready';
    case 'PROCESSING':
      return 'Processing';
    case 'ERROR':
      return 'Error';
    default:
      return status;
  }
}

// ---------------------------------------------------------------------------
// File tree builder
// ---------------------------------------------------------------------------

// Extended file node type with extra data attached during tree building
interface FileTreeNodeWithData extends FileTreeNode {
  fileId?: string;
  filename?: string;
}

function buildFileTree(files: ProjectFile[]): FileTreeNodeWithData[] {
  const root: FileTreeNodeWithData[] = [];

  for (const file of files) {
    const segments = file.path.split('/').filter(Boolean);
    let current = root;

    for (let i = 0; i < segments.length; i++) {
      const seg = segments[i];
      const isFile = i === segments.length - 1;
      const existing = current.find((n) => n.name === seg);

      if (existing) {
        if (!isFile && existing.children) {
          current = existing.children as FileTreeNodeWithData[];
        }
      } else {
        const node: FileTreeNodeWithData = {
          name: seg,
          path: segments.slice(0, i + 1).join('/'),
          type: isFile ? 'file' : 'directory',
          ...(isFile
            ? { language: file.language, fileId: file.id, filename: file.filename }
            : { children: [] }),
        };

        current.push(node);

        if (!isFile) {
          current = node.children as FileTreeNodeWithData[];
        }
      }
    }
  }

  // Sort: directories first (alpha), then files (alpha)
  const sortNodes = (nodes: FileTreeNodeWithData[]): FileTreeNodeWithData[] => {
    nodes.sort((a, b) => {
      if (a.type !== b.type) {
        return a.type === 'directory' ? -1 : 1;
      }
      return a.name.localeCompare(b.name);
    });
    for (const node of nodes) {
      if (node.children) {
        sortNodes(node.children as FileTreeNodeWithData[]);
      }
    }
    return nodes;
  };

  return sortNodes(root);
}

// ---------------------------------------------------------------------------
// Filter tree by search
// ---------------------------------------------------------------------------

function filterTree(
  nodes: FileTreeNodeWithData[],
  query: string
): FileTreeNodeWithData[] {
  if (!query) return nodes;

  const lower = query.toLowerCase();
  const result: FileTreeNodeWithData[] = [];

  for (const node of nodes) {
    if (node.type === 'file') {
      if (
        node.name.toLowerCase().includes(lower) ||
        node.path.toLowerCase().includes(lower)
      ) {
        result.push(node);
      }
    } else if (node.children) {
      const filteredChildren = filterTree(node.children as FileTreeNodeWithData[], query);
      if (filteredChildren.length > 0) {
        result.push({ ...node, children: filteredChildren });
      }
    }
  }

  return result;
}

// ---------------------------------------------------------------------------
// FileTreeItem (recursive)
// ---------------------------------------------------------------------------

interface FileTreeItemProps {
  node: FileTreeNodeWithData;
  depth: number;
  expandedDirs: Set<string>;
  onToggleDir: (path: string) => void;
  onExplain: (fileId: string, filename: string) => void;
}

function FileTreeItem({
  node,
  depth,
  expandedDirs,
  onToggleDir,
  onExplain,
}: FileTreeItemProps) {
  const isExpanded = expandedDirs.has(node.path);
  const isDirectory = node.type === 'directory';

  if (isDirectory) {
    return (
      <div>
        <button
          onClick={() => onToggleDir(node.path)}
          className="flex items-center gap-1.5 w-full rounded-lg px-2 py-1 text-xs hover:bg-muted transition-colors group"
          style={{ paddingLeft: `${depth * 16 + 8}px` }}
        >
          {isExpanded ? (
            <ChevronDown className="h-3 w-3 text-muted-foreground flex-shrink-0" />
          ) : (
            <ChevronRight className="h-3 w-3 text-muted-foreground flex-shrink-0" />
          )}
          {isExpanded ? (
            <FolderOpen className="h-3.5 w-3.5 text-amber-400 flex-shrink-0" />
          ) : (
            <Folder className="h-3.5 w-3.5 text-amber-400 flex-shrink-0" />
          )}
          <span className="truncate text-foreground">{node.name}</span>
          {node.children && node.children.length > 0 && (
            <span className="text-[10px] text-muted-foreground ml-auto opacity-0 group-hover:opacity-100 transition-opacity">
              {node.children.length}
            </span>
          )}
        </button>
        {isExpanded && node.children && (
          <div>
            {node.children.map((child) => (
              <FileTreeItem
                key={child.path}
                node={child}
                depth={depth + 1}
                expandedDirs={expandedDirs}
                onToggleDir={onToggleDir}
                onExplain={onExplain}
              />
            ))}
          </div>
        )}
      </div>
    );
  }

  // File node
  return (
    <div
      className="group flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs cursor-pointer hover:bg-muted transition-colors"
      style={{ paddingLeft: `${depth * 16 + 24}px` }}
    >
      <FileCode className="h-3.5 w-3.5 text-blue-400 flex-shrink-0" />
      <span className="truncate flex-1 text-muted-foreground group-hover:text-foreground transition-colors">
        {node.name}
      </span>
      {node.language && (
        <Badge
          variant="outline"
          className="text-[9px] h-4 px-1 font-normal opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0"
        >
          {node.language}
        </Badge>
      )}
      {node.fileId != null && node.filename != null && (
        <Button
          variant="outline"
          size="sm"
          className="h-5 px-1.5 text-[9px] opacity-0 group-hover:opacity-100 transition-opacity text-emerald-500 border-emerald-500/30 hover:bg-emerald-500/10 hover:text-emerald-400 flex-shrink-0"
          onClick={(e) => {
            e.stopPropagation();
            onExplain(node.fileId!, node.filename!);
          }}
        >
          <Sparkles className="h-2.5 w-2.5 mr-0.5" />
          Explain
        </Button>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// ContextPanel
// ---------------------------------------------------------------------------

export function ContextPanel({
  projectId,
  onProjectSelect,
  onExplainFile,
}: ContextPanelProps) {
  // State
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedProjectFiles, setSelectedProjectFiles] = useState<ProjectFile[]>([]);
  const [isLoadingProjects, setIsLoadingProjects] = useState(false);
  const [isLoadingFiles, setIsLoadingFiles] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [expandedDirs, setExpandedDirs] = useState<Set<string>>(new Set());
  const [searchFilter, setSearchFilter] = useState('');
  const [showUploadDialog, setShowUploadDialog] = useState(false);
  const [showProjectPicker, setShowProjectPicker] = useState(false);
  const [isDeleting, setIsDeleting] = useState<string | null>(null);

  // Upload form state
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadName, setUploadName] = useState('');
  const [uploadDescription, setUploadDescription] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const addToast = useUIStore((s) => s.addToast);

  // Derived
  const selectedProject = useMemo(
    () => projects.find((p) => p.id === projectId) ?? null,
    [projects, projectId]
  );

  const fileTree = useMemo(
    () => buildFileTree(selectedProjectFiles),
    [selectedProjectFiles]
  );

  const filteredTree = useMemo(
    () => filterTree(fileTree, searchFilter),
    [fileTree, searchFilter]
  );

  // -----------------------------------------------------------------------
  // Data fetching
  // -----------------------------------------------------------------------

  const fetchProjects = useCallback(async () => {
    setIsLoadingProjects(true);
    const { data, error: err } = await apiFetch<Project[]>('/api/context/projects');
    if (err) {
      addToast({ type: 'error', title: 'Failed to load projects', description: err });
    }
    if (data) {
      // API returns array with extra `files` and `_count` – normalize to Project type
      const normalized = (data as unknown as (Record<string, unknown> & Project)[]).map((p) => ({
        id: p.id,
        name: p.name,
        description: p.description,
        status: p.status,
        fileCount: p.fileCount ?? (p._count as Record<string, number>)?.files ?? 0,
        chunkCount: p.chunkCount ?? (p._count as Record<string, number>)?.chunks ?? 0,
        totalSize: p.totalSize,
        createdAt: p.createdAt,
        updatedAt: p.updatedAt,
      }));
      setProjects(normalized as Project[]);
    }
    setIsLoadingProjects(false);
  }, [addToast]);

  useEffect(() => {
    fetchProjects();
  }, [fetchProjects]);

  useEffect(() => {
    if (!projectId) {
      setSelectedProjectFiles([]);
      setExpandedDirs(new Set());
      setSearchFilter('');
      return;
    }

    let cancelled = false;
    const fetchFiles = async () => {
      setIsLoadingFiles(true);
      const { data, error: err } = await apiFetch<
        Project & {
          files: (ProjectFile & { _count?: { chunks: number } })[];
        }
      >(`/api/context/projects/${projectId}`);

      if (cancelled) return;

      if (err) {
        addToast({ type: 'error', title: 'Failed to load files', description: err });
      }
      if (data) {
        const raw = data as unknown as {
          files: (ProjectFile & { _count?: { chunks: number } })[];
        };
        const files = raw.files.map((f) => ({
          id: f.id,
          projectId: f.projectId,
          userId: f.userId,
          path: f.path,
          filename: f.filename,
          extension: f.extension,
          language: f.language,
          size: f.size,
          lineCount: f.lineCount,
          createdAt: f.createdAt,
          chunkCount: f._count?.chunks,
        }));
        setSelectedProjectFiles(files);
        // Auto-expand first level
        const firstLevelDirs = new Set(
          files
            .map((f) => f.path.split('/')[0])
            .filter(Boolean)
        );
        setExpandedDirs(firstLevelDirs);
      }
      setIsLoadingFiles(false);
    };

    fetchFiles();
    return () => {
      cancelled = true;
    };
  }, [projectId, addToast]);

  // -----------------------------------------------------------------------
  // Directory toggle
  // -----------------------------------------------------------------------

  const toggleDir = useCallback((path: string) => {
    setExpandedDirs((prev) => {
      const next = new Set(prev);
      if (next.has(path)) {
        next.delete(path);
      } else {
        next.add(path);
      }
      return next;
    });
  }, []);

  // -----------------------------------------------------------------------
  // Upload
  // -----------------------------------------------------------------------

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    setSelectedFile(file);
    if (file) {
      setUploadName(file.name.replace(/\.zip$/i, ''));
    }
  };

  const handleUpload = async () => {
    if (!selectedFile || !uploadName.trim()) return;

    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', selectedFile);
      formData.append('name', uploadName.trim());
      if (uploadDescription.trim()) {
        formData.append('description', uploadDescription.trim());
      }

      const { data, error: err, status } = await fetch('/api/context/upload', {
        method: 'POST',
        body: formData,
        // Do NOT set Content-Type — let browser set multipart boundary
      }).then(async (res) => {
        const json = await res.json();
        return { data: json.data ?? null, error: json.error ?? null, status: res.status };
      });

      if (err) {
        addToast({ type: 'error', title: 'Upload failed', description: err });
      } else if (data) {
        addToast({
          type: 'success',
          title: 'Project uploaded',
          description: data.message ?? `"${uploadName}" uploaded successfully`,
        });

        // Reset form
        setSelectedFile(null);
        setUploadName('');
        setUploadDescription('');
        setShowUploadDialog(false);
        setShowProjectPicker(false);

        // Refresh projects
        await fetchProjects();

        // Auto-select the new project
        if (data.id) {
          onProjectSelect(data.id);
        }
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Upload failed';
      addToast({ type: 'error', title: 'Upload failed', description: message });
    } finally {
      setIsUploading(false);
    }
  };

  // -----------------------------------------------------------------------
  // Delete project
  // -----------------------------------------------------------------------

  const handleDeleteProject = async (projectToDelete: Project) => {
    setIsDeleting(projectToDelete.id);
    const { error: err } = await apiFetch(`/api/context/projects/${projectToDelete.id}`, {
      method: 'DELETE',
    });

    if (err) {
      addToast({ type: 'error', title: 'Delete failed', description: err });
    } else {
      addToast({
        type: 'success',
        title: 'Project deleted',
        description: `"${projectToDelete.name}" has been deleted`,
      });
      if (projectId === projectToDelete.id) {
        onProjectSelect(null);
      }
      fetchProjects();
    }

    setIsDeleting(null);
  };

  // -----------------------------------------------------------------------
  // Select project from picker
  // -----------------------------------------------------------------------

  const handleSelectProject = (project: Project) => {
    onProjectSelect(project.id);
    setShowProjectPicker(false);
  };

  // -----------------------------------------------------------------------
  // Render helpers
  // -----------------------------------------------------------------------

  const projectName = selectedProject?.name ?? '';
  const fileCount = selectedProject?.fileCount ?? selectedProjectFiles.length;

  return (
    <>
      <Sheet>
        <SheetTrigger asChild>
          <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
            <FileCode className="h-4 w-4" />
          </Button>
        </SheetTrigger>
        <SheetContent className="w-[380px] sm:w-[420px] p-0 flex flex-col">
          <SheetHeader className="p-4 pb-2 border-b border-border flex-shrink-0">
            <SheetTitle className="text-base flex items-center gap-2">
              <FileCode className="h-4 w-4 text-emerald-500" />
              Project Context
            </SheetTitle>
          </SheetHeader>

          {/* Project Selector Bar */}
          <div className="px-4 py-3 border-b border-border flex-shrink-0">
            {projectId ? (
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 min-w-0">
                  <FolderOpen className="h-4 w-4 text-emerald-500 flex-shrink-0" />
                  <span className="text-sm font-medium truncate">{projectName}</span>
                  <Badge variant="outline" className="text-[10px]">
                    {fileCount} {fileCount === 1 ? 'file' : 'files'}
                  </Badge>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-6 w-6 p-0"
                  onClick={() => onProjectSelect(null)}
                >
                  <X className="h-3.5 w-3.5" />
                </Button>
              </div>
            ) : (
              <Button
                variant="outline"
                className="w-full"
                onClick={() => setShowProjectPicker(true)}
              >
                <FolderPlus className="h-4 w-4 mr-2" />
                Select Project
              </Button>
            )}
          </div>

          {/* File Explorer */}
          <div className="flex-1 overflow-hidden flex flex-col">
            {projectId && (
              <>
                {/* Search */}
                <div className="px-4 py-2">
                  <div className="relative">
                    <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                    <Input
                      placeholder="Search files..."
                      className="pl-8 h-8 text-xs"
                      value={searchFilter}
                      onChange={(e) => setSearchFilter(e.target.value)}
                    />
                  </div>
                </div>

                {/* File Tree */}
                <ScrollArea className="flex-1 px-2">
                  {isLoadingFiles ? (
                    <div className="space-y-2 px-2 py-4">
                      {Array.from({ length: 8 }).map((_, i) => (
                        <Skeleton key={i} className="h-7 rounded" />
                      ))}
                    </div>
                  ) : filteredTree.length === 0 ? (
                    <div className="text-center py-8 text-xs text-muted-foreground">
                      {searchFilter ? 'No matching files' : 'No files in project'}
                    </div>
                  ) : (
                    <div className="py-1 space-y-0.5">
                      {filteredTree.map((node) => (
                        <FileTreeItem
                          key={node.path}
                          node={node}
                          depth={0}
                          expandedDirs={expandedDirs}
                          onToggleDir={toggleDir}
                          onExplain={onExplainFile}
                        />
                      ))}
                    </div>
                  )}
                </ScrollArea>
              </>
            )}

            {!projectId && (
              <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
                <div className="w-12 h-12 rounded-xl bg-muted flex items-center justify-center mb-3">
                  <FolderOpen className="h-6 w-6 text-muted-foreground" />
                </div>
                <p className="text-sm font-medium mb-1">No Project Selected</p>
                <p className="text-xs text-muted-foreground mb-4">
                  Upload a ZIP file to enable context-aware AI chat
                </p>
                <Button
                  size="sm"
                  className="bg-emerald-600 hover:bg-emerald-700 text-white"
                  onClick={() => setShowProjectPicker(true)}
                >
                  <Upload className="h-4 w-4 mr-2" />
                  Upload Project
                </Button>
              </div>
            )}
          </div>

          {/* Upload Progress */}
          {isUploading && (
            <div className="px-4 py-3 border-t border-border flex-shrink-0">
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Processing project...</span>
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>

      {/* ----------------------------------------------------------------- */}
      {/* Upload Dialog                                                      */}
      {/* ----------------------------------------------------------------- */}
      <Dialog open={showUploadDialog} onOpenChange={setShowUploadDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Upload className="h-4 w-4 text-emerald-500" />
              Upload Project
            </DialogTitle>
            <DialogDescription>
              Upload a ZIP file containing your project&apos;s source code
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 pt-2">
            {/* File selection */}
            <input
              ref={fileInputRef}
              type="file"
              accept=".zip"
              className="hidden"
              onChange={handleFileSelect}
            />

            {!selectedFile ? (
              <button
                onClick={() => fileInputRef.current?.click()}
                className="w-full border-2 border-dashed border-border rounded-xl p-6 flex flex-col items-center gap-2 hover:border-emerald-500/50 hover:bg-emerald-500/5 transition-colors cursor-pointer"
              >
                <div className="w-10 h-10 rounded-lg bg-muted flex items-center justify-center">
                  <FolderPlus className="h-5 w-5 text-muted-foreground" />
                </div>
                <p className="text-sm text-muted-foreground">
                  Click to select a ZIP file
                </p>
                <p className="text-[10px] text-muted-foreground">
                  Max 50MB · Supported code archives
                </p>
              </button>
            ) : (
              <div className="border border-border rounded-xl p-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-emerald-500/10 flex items-center justify-center flex-shrink-0">
                    <File className="h-5 w-5 text-emerald-500" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{selectedFile.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {formatBytes(selectedFile.size)}
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 w-7 p-0"
                    onClick={() => {
                      setSelectedFile(null);
                      setUploadName('');
                      if (fileInputRef.current) fileInputRef.current.value = '';
                    }}
                  >
                    <X className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            )}

            {/* Name */}
            <div className="space-y-2">
              <Label htmlFor="upload-name" className="text-xs">
                Project Name
              </Label>
              <Input
                id="upload-name"
                placeholder="My Project"
                value={uploadName}
                onChange={(e) => setUploadName(e.target.value)}
                className="h-9 text-sm"
              />
            </div>

            {/* Description */}
            <div className="space-y-2">
              <Label htmlFor="upload-desc" className="text-xs">
                Description{' '}
                <span className="text-muted-foreground">(optional)</span>
              </Label>
              <Textarea
                id="upload-desc"
                placeholder="Brief description of the project..."
                value={uploadDescription}
                onChange={(e) => setUploadDescription(e.target.value)}
                className="text-sm min-h-[60px] resize-none"
              />
            </div>

            {/* Actions */}
            <div className="flex justify-end gap-2 pt-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setShowUploadDialog(false);
                  setSelectedFile(null);
                  setUploadName('');
                  setUploadDescription('');
                }}
                disabled={isUploading}
              >
                Cancel
              </Button>
              <Button
                size="sm"
                className="bg-emerald-600 hover:bg-emerald-700 text-white"
                onClick={handleUpload}
                disabled={isUploading || !selectedFile || !uploadName.trim()}
              >
                {isUploading ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Uploading...
                  </>
                ) : (
                  <>
                    <Upload className="h-4 w-4 mr-2" />
                    Upload
                  </>
                )}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* ----------------------------------------------------------------- */}
      {/* Project Picker Dialog                                              */}
      {/* ----------------------------------------------------------------- */}
      <Dialog open={showProjectPicker} onOpenChange={setShowProjectPicker}>
        <DialogContent className="sm:max-w-lg max-h-[80vh] flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FolderOpen className="h-4 w-4 text-emerald-500" />
              Select Project
            </DialogTitle>
            <DialogDescription>
              Choose a project to use as context for AI chat
            </DialogDescription>
          </DialogHeader>

          {/* New Project button */}
          <Button
            variant="outline"
            className="w-full justify-start gap-2 mb-3 border-dashed"
            onClick={() => {
              setShowProjectPicker(false);
              setShowUploadDialog(true);
            }}
          >
            <FolderPlus className="h-4 w-4 text-emerald-500" />
            Upload New Project
          </Button>

          {/* Project list */}
          <div className="flex-1 overflow-y-auto -mx-6 px-6">
            {isLoadingProjects ? (
              <div className="space-y-3">
                {Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="border border-border rounded-xl p-4 space-y-2">
                    <Skeleton className="h-4 w-2/3" />
                    <Skeleton className="h-3 w-1/2" />
                  </div>
                ))}
              </div>
            ) : projects.length === 0 ? (
              <div className="text-center py-10">
                <div className="w-12 h-12 rounded-xl bg-muted flex items-center justify-center mx-auto mb-3">
                  <Folder className="h-6 w-6 text-muted-foreground" />
                </div>
                <p className="text-sm font-medium mb-1">No Projects Yet</p>
                <p className="text-xs text-muted-foreground">
                  Upload a ZIP file to get started
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {projects.map((project) => (
                  <div
                    key={project.id}
                    className={`group border rounded-xl p-3 cursor-pointer transition-colors hover:border-emerald-500/50 hover:bg-emerald-500/5 ${
                      projectId === project.id
                        ? 'border-emerald-500/50 bg-emerald-500/5'
                        : 'border-border'
                    }`}
                    onClick={() => handleSelectProject(project)}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          {project.status === 'READY' ? (
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 flex-shrink-0" />
                          ) : project.status === 'PROCESSING' ? (
                            <Loader2 className="h-3.5 w-3.5 text-amber-500 flex-shrink-0 animate-spin" />
                          ) : (
                            <AlertCircle className="h-3.5 w-3.5 text-red-500 flex-shrink-0" />
                          )}
                          <span className="text-sm font-medium truncate">
                            {project.name}
                          </span>
                          <Badge
                            variant="outline"
                            className={`text-[9px] h-4 px-1 flex-shrink-0 ${statusColor(project.status)}`}
                          >
                            {statusLabel(project.status)}
                          </Badge>
                        </div>
                        {project.description && (
                          <p className="text-xs text-muted-foreground line-clamp-1 mb-1.5">
                            {project.description}
                          </p>
                        )}
                        <div className="flex items-center gap-3 text-[10px] text-muted-foreground">
                          <span className="flex items-center gap-1">
                            <File className="h-3 w-3" />
                            {project.fileCount} {project.fileCount === 1 ? 'file' : 'files'}
                          </span>
                          <span className="flex items-center gap-1">
                            <Sparkles className="h-3 w-3" />
                            {project.chunkCount} chunks
                          </span>
                          {project.totalSize > 0 && (
                            <span>{formatBytes(project.totalSize)}</span>
                          )}
                        </div>
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 w-7 p-0 opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground hover:text-destructive"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteProject(project);
                        }}
                        disabled={isDeleting === project.id}
                      >
                        {isDeleting === project.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="h-3.5 w-3.5" />
                        )}
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

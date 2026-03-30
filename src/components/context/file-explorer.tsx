'use client';

import { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ChevronRight, ChevronDown, File, Folder, FolderOpen,
  FileCode2, FileJson, FileText, Search, X, Trash2,
  Eye, Sparkles, Hash
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';
import { useChatStore } from '@/store/chat-store';
import { apiFetch } from '@/lib/api';
import type { ProjectFile, FileTreeNode } from '@/types';

// ============================================================
// FILE TREE NODE (recursive)
// ============================================================

function FileTreeNodeComponent({
  node,
  depth,
  onExplain,
  onView,
}: {
  node: FileTreeNode;
  depth: number;
  onExplain: (file: ProjectFile) => void;
  onView: (file: ProjectFile) => void;
}) {
  const [expanded, setExpanded] = useState(depth < 2);
  const isDir = node.type === 'directory';

  const getFileIcon = () => {
    if (!node.language) return <File className="h-3.5 w-3.5" />;
    switch (node.language) {
      case 'JavaScript': case 'TypeScript': return <FileCode2 className="h-3.5 w-3.5" />;
      case 'JSON': return <FileJson className="h-3.5 w-3.5" />;
      case 'Java': return <FileCode2 className="h-3.5 w-3.5" />;
      default: return <FileText className="h-3.5 w-3.5" />;
    }
  };

  return (
    <div>
      <div
        className={`group flex items-center gap-1.5 px-2 py-1 rounded-md cursor-pointer text-xs transition-colors hover:bg-muted ${
          isDir ? 'font-medium text-foreground' : 'text-muted-foreground'
        }`}
        style={{ paddingLeft: `${depth * 12 + 8}px` }}
        onClick={() => isDir && setExpanded(!expanded)}
      >
        {isDir ? (
          <>
            {expanded ? <ChevronDown className="h-3 w-3 flex-shrink-0 text-muted-foreground" /> : <ChevronRight className="h-3 w-3 flex-shrink-0 text-muted-foreground" />}
            {expanded ? <FolderOpen className="h-3.5 w-3.5 flex-shrink-0 text-amber-500" /> : <Folder className="h-3.5 w-3.5 flex-shrink-0 text-amber-500" />}
          </>
        ) : (
          <>
            <span className="w-3 flex-shrink-0" />
            <span className="text-muted-foreground/60">{getFileIcon()}</span>
          </>
        )}
        <span className="truncate flex-1">{node.name}</span>
        {!isDir && (
          <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
            {node.language && (
              <Badge variant="outline" className="text-[8px] px-1 py-0 h-3.5 border-border/50">
                {node.language}
              </Badge>
            )}
            {node.lineCount !== undefined && node.lineCount > 0 && (
              <span className="text-[9px] text-muted-foreground/60 mr-1">{node.lineCount}L</span>
            )}
            <button
              onClick={(e) => {
                e.stopPropagation();
                if (onExplain) onExplain(node as unknown as ProjectFile);
              }}
              className="p-0.5 rounded hover:bg-emerald-500/20 text-muted-foreground hover:text-emerald-500 transition-colors"
              title="Explain this file"
            >
              <Sparkles className="h-3 w-3" />
            </button>
            <button
              onClick={(e) => {
                e.stopPropagation();
                if (onView) onView(node as unknown as ProjectFile);
              }}
              className="p-0.5 rounded hover:bg-emerald-500/20 text-muted-foreground hover:text-emerald-500 transition-colors"
              title="View file"
            >
              <Eye className="h-3 w-3" />
            </button>
          </div>
        )}
      </div>
      {isDir && expanded && node.children && (
        <AnimatePresence>
          {node.children.map((child) => (
            <FileTreeNodeComponent
              key={child.path}
              node={child}
              depth={depth + 1}
              onExplain={onExplain}
              onView={onView}
            />
          ))}
        </AnimatePresence>
      )}
    </div>
  );
}

// ============================================================
// FILE EXPLORER PANEL
// ============================================================

export interface FileTreeNode {
  name: string;
  path: string;
  type: 'file' | 'directory';
  language?: string | null;
  size?: number;
  lineCount?: number;
  children?: FileTreeNode[];
}

export function FileExplorer({
  onExplainFile,
  onViewFile,
}: {
  onExplainFile: (file: ProjectFile) => void;
  onViewFile: (file: ProjectFile) => void;
}) {
  const { activeProject, projectFiles } = useChatStore();
  const [searchQuery, setSearchQuery] = useState('');

  const tree = useMemo(() => {
    if (!projectFiles.length) return [];

    const filtered = searchQuery
      ? projectFiles.filter(f =>
          f.path.toLowerCase().includes(searchQuery.toLowerCase()) ||
          f.filename.toLowerCase().includes(searchQuery.toLowerCase())
        )
      : projectFiles;

    return buildTree(filtered);
  }, [projectFiles, searchQuery]);

  if (!activeProject) {
    return (
      <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
        <FileCode2 className="h-10 w-10 text-muted-foreground/30 mb-3" />
        <p className="text-sm font-medium text-muted-foreground">No project loaded</p>
        <p className="text-xs text-muted-foreground/70 mt-1">Upload a ZIP file to enable context-aware AI</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      {/* Project Header */}
      <div className="px-3 py-2 border-b border-border">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2 min-w-0">
            <FolderOpen className="h-4 w-4 text-amber-500 flex-shrink-0" />
            <span className="text-xs font-medium truncate">{activeProject.name}</span>
          </div>
          <Badge variant="outline" className="text-[9px] flex-shrink-0 bg-emerald-500/10 border-emerald-500/30 text-emerald-500">
            {activeProject.fileCount} files · {activeProject.chunkCount} chunks
          </Badge>
        </div>
        {/* Search */}
        <div className="relative">
          <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3 w-3 text-muted-foreground" />
          <Input
            placeholder="Search files..."
            className="pl-7 h-7 text-xs"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      {/* File Tree */}
      <ScrollArea className="flex-1 px-1 py-1">
        {projectFiles.length === 0 ? (
          <div className="text-center py-8">
            <Skeleton className="h-4 w-24 mx-auto mb-2" />
            <Skeleton className="h-3 w-32 mx-auto" />
          </div>
        ) : (
          <div className="py-1">
            {tree.map((node) => (
              <FileTreeNodeComponent
                key={node.path}
                node={node}
                depth={0}
                onExplain={onExplainFile}
                onView={onViewFile}
              />
            ))}
          </div>
        )}
      </ScrollArea>
    </div>
  );
}

// ============================================================
// HELPERS
// ============================================================

function buildTree(files: ProjectFile[]): FileTreeNode[] {
  const root: FileTreeNode[] = [];
  const sorted = [...files].sort((a, b) => a.path.localeCompare(b.path));

  for (const file of sorted) {
    const parts = file.path.split('/').filter(Boolean);
    let current = root;

    for (let i = 0; i < parts.length; i++) {
      const part = parts[i];
      const isFile = i === parts.length - 1;
      const fullPath = parts.slice(0, i + 1).join('/');
      let existing = current.find((n) => n.name === part);

      if (!existing) {
        existing = {
          name: part,
          path: fullPath,
          type: isFile ? 'file' : 'directory',
          language: isFile ? file.language : undefined,
          size: isFile ? file.size : undefined,
          lineCount: isFile ? file.lineCount : undefined,
          children: isFile ? undefined : [],
        };
        current.push(existing);
      }

      if (!isFile && existing.children) {
        current = existing.children;
      }
    }
  }

  const sortNodes = (nodes: FileTreeNode[]): FileTreeNode[] => {
    return nodes
      .sort((a, b) => {
        if (a.type !== b.type) return a.type === 'directory' ? -1 : 1;
        return a.name.localeCompare(b.name);
      })
      .map((n) => (n.children ? { ...n, children: sortNodes(n.children) } : n));
  };

  return sortNodes(root);
}

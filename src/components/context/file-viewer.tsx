'use client';

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X, FileCode2, Copy, Check, Sparkles, Hash, Clock
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';
import { useChatStore } from '@/store/chat-store';
import { useUIStore } from '@/store/ui-store';
import { apiFetch } from '@/lib/api';
import type { ProjectFile, ContextChunk } from '@/types';

// ============================================================
// FILE VIEWER
// ============================================================

export function FileViewer() {
  const { selectedFile, setFileViewerOpen, setSelectedFile } = useChatStore();
  const { addToast } = useUIStore();
  const [fileContent, setFileContent] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!selectedFile) return;
    setLoading(true);
    apiFetch(`/api/context/files/${selectedFile.id}`).then((res) => {
      if (res.data) {
        const file = res.data as ProjectFile & { content: string };
        setFileContent(file.content || '');
      }
      setLoading(false);
    });
  }, [selectedFile?.id]);

  const handleCopy = () => {
    if (fileContent) {
      navigator.clipboard.writeText(fileContent);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      addToast({ type: 'success', title: 'Copied to clipboard' });
    }
  };

  if (!selectedFile) return null;

  const lines = fileContent ? fileContent.split('\n') : [];

  return (
    <motion.div
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 20 }}
      className="absolute inset-0 z-30 bg-background border-l border-border flex flex-col"
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-border flex-shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <FileCode2 className="h-4 w-4 text-emerald-500 flex-shrink-0" />
          <div className="min-w-0">
            <p className="text-sm font-medium truncate">{selectedFile.filename}</p>
            <p className="text-[10px] text-muted-foreground truncate">{selectedFile.path}</p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 flex-shrink-0">
          {selectedFile.language && (
            <Badge variant="outline" className="text-[9px]">{selectedFile.language}</Badge>
          )}
          <Badge variant="outline" className="text-[9px]">
            {lines.length} lines
          </Badge>
          <Button variant="ghost" size="sm" onClick={handleCopy} className="h-7 w-7 p-0">
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
          </Button>
          <Button variant="ghost" size="sm" onClick={() => { setFileViewerOpen(false); setSelectedFile(null); }} className="h-7 w-7 p-0">
            <X className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      {/* Code */}
      <ScrollArea className="flex-1">
        {loading ? (
          <div className="p-4 space-y-2">
            {Array.from({ length: 20 }).map((_, i) => (
              <Skeleton key={i} className="h-4 w-full" style={{ width: `${70 + Math.random() * 30}%` }} />
            ))}
          </div>
        ) : fileContent ? (
          <div className="p-4">
            <pre className="text-xs leading-5 font-mono">
              <code>
                {lines.map((line, i) => (
                  <div key={i} className="flex hover:bg-muted/50 px-2 -mx-2 rounded">
                    <span className="w-10 text-right text-muted-foreground/40 select-none mr-4 flex-shrink-0">
                      {i + 1}
                    </span>
                    <span className="text-foreground/80">{line || ' '}</span>
                  </div>
                ))}
              </code>
            </pre>
          </div>
        ) : (
          <div className="flex items-center justify-center h-full text-muted-foreground text-sm">
            No content available
          </div>
        )}
      </ScrollArea>
    </motion.div>
  );
}

// ============================================================
// CONTEXT CHUNKS DISPLAY (shows which chunks were retrieved)
// ============================================================

export function ContextChunksDisplay() {
  const { lastContextChunks, activeProject } = useChatStore();

  if (!lastContextChunks.length) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="px-4 py-2"
    >
      <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-3">
        <div className="flex items-center gap-2 mb-2">
          <Hash className="h-3.5 w-3.5 text-emerald-500" />
          <span className="text-xs font-medium text-emerald-500">
            {lastContextChunks.length} relevant code chunks retrieved
          </span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {lastContextChunks.map((chunk, i) => (
            <Badge
              key={`${chunk.filePath}-${chunk.startLine}`}
              variant="outline"
              className="text-[9px] px-1.5 py-0 bg-emerald-500/5 border-emerald-500/20"
            >
              {chunk.filename}:{chunk.startLine}-{chunk.endLine}
              <span className="ml-1 text-emerald-500">{Math.round(chunk.score * 100)}%</span>
            </Badge>
          ))}
        </div>
      </div>
    </motion.div>
  );
}

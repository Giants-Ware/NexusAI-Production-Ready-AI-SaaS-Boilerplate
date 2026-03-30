'use client';

import { useState, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Upload, FileArchive, X, Loader2, CheckCircle2,
  Sparkles
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger,
} from '@/components/ui/dialog';
import { useChatStore } from '@/store/chat-store';
import { useAuthStore } from '@/store/auth-store';
import { useUIStore } from '@/store/ui-store';
import { apiFetch } from '@/lib/api';
import type { Project } from '@/types';

export function ProjectUploadDialog() {
  const { accessToken, setActiveProject, setProjectFiles } = useChatStore();
  const { addToast } = useUIStore();
  const [open, setOpen] = useState(false);
  const [projectName, setProjectName] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [dragOver, setDragOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleUpload = useCallback(async () => {
    if (!file) return;
    setIsUploading(true);
    setUploadProgress(10);

    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('name', projectName || file.name.replace('.zip', ''));

      const res = await fetch('/api/context/upload', {
        method: 'POST',
        headers: {
          ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        },
        body: formData,
      });

      setUploadProgress(50);
      const data = await res.json();

      if (!data.success) {
        throw new Error(data.error || 'Upload failed');
      }

      setUploadProgress(90);

      const project = data.data.project as Project;
      setActiveProject(project);

      const filesRes = await apiFetch(`/api/context/files?projectId=${project.id}`);
      if (filesRes.data) {
        const d = filesRes.data as { files: import('@/types').ProjectFile[] };
        setProjectFiles(d.files);
      }

      setUploadProgress(100);
      addToast({
        type: 'success',
        title: 'Project uploaded!',
        description: `${project.fileCount} files → ${project.chunkCount} chunks`,
      });

      setTimeout(() => {
        setOpen(false);
        setFile(null);
        setProjectName('');
      }, 600);
    } catch (err: unknown) {
      addToast({
        type: 'error',
        title: 'Upload failed',
        description: err instanceof Error ? err.message : 'Something went wrong',
      });
    } finally {
      setIsUploading(false);
      setUploadProgress(0);
    }
  }, [file, projectName, accessToken, addToast, setActiveProject, setProjectFiles]);

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const droppedFile = e.dataTransfer.files[0];
    if (droppedFile && droppedFile.name.endsWith('.zip')) {
      setFile(droppedFile);
      if (!projectName) setProjectName(droppedFile.name.replace('.zip', ''));
    }
  };

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { setOpen(v); }}>
      <DialogTrigger asChild>
        <Button size="sm" className="bg-emerald-600 hover:bg-emerald-700 text-white h-8 gap-1.5">
          <Upload className="h-3.5 w-3.5" />
          <span className="text-xs">Upload Project</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileArchive className="h-5 w-5 text-emerald-500" />
            Upload Code Project
          </DialogTitle>
          <DialogDescription>
            Upload a ZIP file of your codebase. It will be parsed, chunked, and indexed for context-aware AI analysis.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 pt-2">
          <div className="space-y-2">
            <Label htmlFor="proj-name">Project Name</Label>
            <Input
              id="proj-name"
              placeholder="My Project"
              value={projectName}
              onChange={(e) => setProjectName(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label>ZIP File</Label>
            <div
              onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={handleDrop}
              onClick={() => inputRef.current?.click()}
              className={`relative border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all ${
                dragOver ? 'border-emerald-500 bg-emerald-500/10' :
                file ? 'border-emerald-500/50 bg-emerald-500/5' :
                'border-border hover:border-muted-foreground/50 hover:bg-muted/30'
              }`}
            >
              <input
                ref={inputRef}
                type="file"
                accept=".zip"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) { setFile(f); if (!projectName) setProjectName(f.name.replace('.zip', '')); }
                }}
              />
              {file ? (
                <div className="space-y-2">
                  <div className="w-12 h-12 rounded-xl bg-emerald-500/10 flex items-center justify-center mx-auto">
                    <CheckCircle2 className="h-6 w-6 text-emerald-500" />
                  </div>
                  <p className="text-sm font-medium">{file.name}</p>
                  <p className="text-xs text-muted-foreground">{formatSize(file.size)}</p>
                  <button onClick={(e) => { e.stopPropagation(); setFile(null); }} className="text-xs text-muted-foreground hover:text-foreground">Remove</button>
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="w-12 h-12 rounded-xl bg-muted flex items-center justify-center mx-auto">
                    <Upload className="h-5 w-5 text-muted-foreground" />
                  </div>
                  <p className="text-sm font-medium">{dragOver ? 'Drop ZIP here' : 'Drag & drop a ZIP file'}</p>
                  <p className="text-xs text-muted-foreground">or click to browse · Max 20MB</p>
                </div>
              )}
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <span className="text-[10px] text-muted-foreground">Supports:</span>
            {['Java', 'JS', 'TS', 'Python', 'Go', 'Rust', 'C++', 'Ruby', 'PHP', 'HTML', 'CSS', 'JSON', 'YAML'].map(l => (
              <Badge key={l} variant="outline" className="text-[9px] px-1.5 py-0">{l}</Badge>
            ))}
          </div>
          <AnimatePresence>
            {isUploading && (
              <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="space-y-2">
                <Progress value={uploadProgress} className="h-2" />
                <p className="text-xs text-muted-foreground text-center">
                  {uploadProgress < 50 ? 'Uploading...' : uploadProgress < 90 ? 'Parsing & chunking...' : 'Building search index...'}
                </p>
              </motion.div>
            )}
          </AnimatePresence>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setOpen(false)} disabled={isUploading}>Cancel</Button>
            <Button onClick={handleUpload} disabled={!file || isUploading} className="bg-emerald-600 hover:bg-emerald-700 text-white">
              {isUploading ? (
                <div className="flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin" /><span>Processing...</span></div>
              ) : (
                <div className="flex items-center gap-2"><Sparkles className="h-4 w-4" /><span>Upload & Index</span></div>
              )}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

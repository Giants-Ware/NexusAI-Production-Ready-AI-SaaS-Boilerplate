'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  MessageSquare, Plus, Search, Send, Trash2, Bot, User,
  PanelLeftClose, PanelLeftOpen, MoreHorizontal, Sparkles,
  Database, ChevronRight, Code2, FileCode2, X, Eye
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';
import { useChatStore } from '@/store/chat-store';
import { useAuthStore } from '@/store/auth-store';
import { useUIStore } from '@/store/ui-store';
import { apiFetch } from '@/lib/api';
import { ChatModeToggle, ContextPanel, ProjectSelector } from '@/components/context/context-panel';
import { FileViewer, ContextChunksDisplay } from '@/components/context/file-viewer';
import type { Conversation, Message as MessageType, ProjectFile } from '@/types';
import ReactMarkdown from 'react-markdown';

// ============================================================
// MESSAGE BUBBLE
// ============================================================

function MessageBubble({ message }: { message: MessageType }) {
  const isUser = message.role === 'user';
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className={`flex gap-3 ${isUser ? 'flex-row-reverse' : ''}`}
    >
      <Avatar className="h-8 w-8 flex-shrink-0 mt-1">
        <AvatarFallback className={isUser
          ? 'bg-emerald-600 text-white text-xs'
          : 'bg-secondary text-secondary-foreground text-xs'
        }>
          {isUser ? <User className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
        </AvatarFallback>
      </Avatar>
      <div className={`max-w-[80%] ${isUser ? 'text-right' : ''}`}>
        <div className={`inline-block rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
          isUser
            ? 'bg-emerald-600 text-white rounded-tr-md'
            : 'bg-card border border-border rounded-tl-md'
        }`}>
          {isUser ? (
            <p className="whitespace-pre-wrap">{message.content}</p>
          ) : (
            <div className="prose prose-sm dark:prose-invert max-w-none prose-headings:mt-3 prose-headings:mb-1 prose-p:my-1 prose-pre:my-2 prose-ul:my-1 prose-ol:my-1">
              <ReactMarkdown>{message.content}</ReactMarkdown>
            </div>
          )}
        </div>
        {message.tokensUsed > 0 && !isUser && (
          <p className="text-[10px] text-muted-foreground mt-1 ml-1">
            {message.tokensUsed} tokens · {message.latencyMs}ms
          </p>
        )}
      </div>
    </motion.div>
  );
}

function TypingIndicator() {
  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="flex gap-3">
      <Avatar className="h-8 w-8 flex-shrink-0 mt-1">
        <AvatarFallback className="bg-secondary text-secondary-foreground text-xs">
          <Bot className="h-4 w-4" />
        </AvatarFallback>
      </Avatar>
      <div className="bg-card border border-border rounded-2xl rounded-tl-md px-4 py-3">
        <div className="flex items-center gap-1.5">
          <div className="w-2 h-2 rounded-full bg-emerald-500 animate-bounce" style={{ animationDelay: '0ms' }} />
          <div className="w-2 h-2 rounded-full bg-emerald-500 animate-bounce" style={{ animationDelay: '150ms' }} />
          <div className="w-2 h-2 rounded-full bg-emerald-500 animate-bounce" style={{ animationDelay: '300ms' }} />
        </div>
      </div>
    </motion.div>
  );
}

// ============================================================
// MAIN CHAT PAGE
// ============================================================

export function ChatPage() {
  const [input, setInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoadingConvos, setIsLoadingConvos] = useState(false);
  const [isLoadingMessages, setIsLoadingMessages] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const streamingContentRef = useRef<string>('');

  const {
    conversations, currentConversation, messages,
    isStreaming, streamingContent,
    setConversations, setCurrentConversation, setMessages,
    addMessage, setStreaming, appendStreamingContent,
    resetStreamingContent, addConversation, removeConversation,
    setLoadingMessages,
    // Context-aware state
    chatMode, activeProject, isContextPanelOpen,
    setContextPanelOpen, setLastContextChunks,
    setSelectedFile, setFileViewerOpen,
  } = useChatStore();

  const { accessToken } = useAuthStore();
  const { sidebarOpen, toggleSidebar } = useUIStore();

  const fetchConversations = useCallback(async () => {
    setIsLoadingConvos(true);
    const { data } = await apiFetch('/api/ai/conversations');
    if (data) {
      setConversations((data as { conversations: Conversation[] }).conversations);
    }
    setIsLoadingConvos(false);
  }, [setConversations]);

  const fetchMessages = useCallback(async (convId: string) => {
    setIsLoadingMessages(true);
    setLoadingMessages(true);
    const { data } = await apiFetch(`/api/ai/conversations/${convId}`);
    if (data) {
      const conv = data as Conversation;
      setCurrentConversation(conv);
      setMessages(conv.messages || []);
    }
    setIsLoadingMessages(false);
    setLoadingMessages(false);
  }, [setCurrentConversation, setMessages, setLoadingMessages]);

  useEffect(() => { fetchConversations(); }, [fetchConversations]);
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streamingContent]);

  const selectConversation = (conv: Conversation) => fetchMessages(conv.id);

  const createNewChat = () => {
    setCurrentConversation(null);
    setMessages([]);
    resetStreamingContent();
    setLastContextChunks([]);
  };

  const deleteConversation = async (id: string) => {
    await apiFetch(`/api/ai/conversations/${id}`, { method: 'DELETE' });
    removeConversation(id);
    if (currentConversation?.id === id) {
      setCurrentConversation(null);
      setMessages([]);
    }
  };

  // ============================================================
  // EXPLAIN FILE HANDLER
  // ============================================================

  const handleExplainFile = async (file: ProjectFile) => {
    if (!activeProject) return;
    setInput(`Explain the file ${file.path} in detail. What does it do?`);
    setChatMode('project');
    // Auto-send after a small delay
    setTimeout(() => {
      const syntheticEvent = { preventDefault: () => {} } as React.KeyboardEvent;
      sendMessageWithFile(file.id);
    }, 100);
  };

  const handleViewFile = (file: ProjectFile) => {
    setSelectedFile(file);
    setFileViewerOpen(true);
  };

  // ============================================================
  // SEND MESSAGE (with optional RAG context)
  // ============================================================

  const sendMessageWithFile = async (fileId?: string) => {
    const userMessage = input.trim() || `Explain this file to me`;
    setInput('');
    resetStreamingContent();
    streamingContentRef.current = '';

    const tempUserMsg: MessageType = {
      id: `temp-${Date.now()}`,
      conversationId: currentConversation?.id || '',
      role: 'user',
      content: userMessage,
      tokensUsed: 0,
      model: null,
      latencyMs: 0,
      createdAt: new Date().toISOString(),
    };
    addMessage(tempUserMsg);
    setStreaming(true);

    try {
      let systemPrompt = 'You are a helpful AI assistant. Be concise and accurate in your responses.';

      // If in project mode, fetch relevant context
      if (chatMode === 'project' && activeProject) {
        const contextRes = await apiFetch('/api/ai/context-chat', {
          method: 'POST',
          body: JSON.stringify({
            message: userMessage,
            projectId: activeProject.id,
            conversationId: currentConversation?.id,
            fileId: fileId || undefined,
          }),
        });

        if (contextRes.data && !contextRes.error) {
          const ctx = contextRes.data as {
            systemPrompt: string;
            contextChunks: { filePath: string; filename: string; language: string | null; startLine: number; endLine: number; score: number }[];
          };
          systemPrompt = ctx.systemPrompt;
          setLastContextChunks(ctx.contextChunks);
        } else if (contextRes.error) {
          // If no relevant chunks found, still proceed with general mode
          setLastContextChunks([]);
        }
      } else {
        setLastContextChunks([]);
      }

      // Stream the AI response
      const res = await fetch('/api/ai/stream', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        },
        body: JSON.stringify({
          message: userMessage,
          conversationId: currentConversation?.id,
          systemPrompt,
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Stream failed');
      }

      const reader = res.body?.getReader();
      const decoder = new TextDecoder();

      if (reader) {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          const chunk = decoder.decode(value, { stream: true });
          const lines = chunk.split('\n');

          for (const line of lines) {
            if (line.startsWith('data: ')) {
              try {
                const parsed = JSON.parse(line.substring(6));
                if (parsed.type === 'token') {
                  streamingContentRef.current += parsed.content;
                  appendStreamingContent(parsed.content);
                } else if (parsed.type === 'done') {
                  const fullContent = streamingContentRef.current;
                  const assistantMsg: MessageType = {
                    id: `msg-${Date.now()}`,
                    conversationId: currentConversation?.id || parsed.conversationId || '',
                    role: 'assistant',
                    content: fullContent,
                    tokensUsed: parsed.usage?.totalTokens || 0,
                    model: 'default',
                    latencyMs: 0,
                    createdAt: new Date().toISOString(),
                  };
                  addMessage(assistantMsg);
                  streamingContentRef.current = '';
                  resetStreamingContent();

                  if (!currentConversation) {
                    fetchConversations();
                    if (parsed.conversationId) fetchMessages(parsed.conversationId);
                  }
                } else if (parsed.type === 'error') {
                  console.error('Stream error:', parsed.error);
                  streamingContentRef.current = '';
                  resetStreamingContent();
                }
              } catch { /* skip non-JSON */ }
            }
          }
        }
      }
    } catch (err: unknown) {
      console.error('Send message error:', err);
      const fullContent = streamingContentRef.current;
      if (fullContent) {
        addMessage({
          id: `err-${Date.now()}`,
          conversationId: currentConversation?.id || '',
          role: 'assistant',
          content: fullContent,
          tokensUsed: 0,
          model: null,
          latencyMs: 0,
          createdAt: new Date().toISOString(),
        });
      }
      addMessage({
        id: `err2-${Date.now()}`,
        conversationId: currentConversation?.id || '',
        role: 'assistant',
        content: `⚠️ Error: ${err instanceof Error ? err.message : 'Failed to send message'}`,
        tokensUsed: 0,
        model: null,
        latencyMs: 0,
        createdAt: new Date().toISOString(),
      });
      streamingContentRef.current = '';
      resetStreamingContent();
    } finally {
      setStreaming(false);
    }
  };

  const sendMessage = async () => {
    if (!input.trim() || isStreaming) return;
    await sendMessageWithFile();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const filteredConversations = conversations.filter(c =>
    c.title.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // ============================================================
  // RENDER
  // ============================================================

  // Chat mode is project but no active project → show project selector
  const showProjectSelector = chatMode === 'project' && !activeProject;
  const showEmptyState = !currentConversation && messages.length === 0 && !isStreaming && !showProjectSelector;

  return (
    <div className="flex h-screen bg-background">
      {/* ========== LEFT SIDEBAR (Conversations) ========== */}
      <AnimatePresence>
        {sidebarOpen && (
          <motion.div
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: 280, opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="border-r border-border flex-shrink-0 overflow-hidden"
          >
            <div className="w-[280px] h-full flex flex-col">
              <div className="p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <Button variant="ghost" size="sm" onClick={toggleSidebar} className="h-8 w-8 p-0">
                    <PanelLeftClose className="h-4 w-4" />
                  </Button>
                  <Button onClick={createNewChat} size="sm" className="bg-emerald-600 hover:bg-emerald-700 text-white h-8 gap-1.5">
                    <Plus className="h-4 w-4" />
                    <span className="text-xs">New Chat</span>
                  </Button>
                </div>
                <div className="relative">
                  <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                  <Input placeholder="Search..." className="pl-8 h-8 text-xs" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} />
                </div>
              </div>
              <Separator />
              <ScrollArea className="flex-1 px-2 py-2">
                {isLoadingConvos ? (
                  <div className="space-y-2 px-2">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-12 rounded-lg" />)}</div>
                ) : filteredConversations.length === 0 ? (
                  <div className="text-center text-xs text-muted-foreground py-8 px-4">No conversations yet</div>
                ) : (
                  <div className="space-y-1">
                    {filteredConversations.map((conv) => (
                      <div
                        key={conv.id}
                        onClick={() => selectConversation(conv)}
                        className={`group flex items-center gap-2 px-3 py-2.5 rounded-lg cursor-pointer text-sm transition-colors ${
                          currentConversation?.id === conv.id ? 'bg-secondary text-secondary-foreground' : 'hover:bg-muted text-muted-foreground hover:text-foreground'
                        }`}
                      >
                        <MessageSquare className="h-4 w-4 flex-shrink-0" />
                        <span className="truncate flex-1 text-xs">{conv.title}</span>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="sm" className="h-6 w-6 p-0 opacity-0 group-hover:opacity-100 transition-opacity" onClick={(e) => e.stopPropagation()}>
                              <MoreHorizontal className="h-3.5 w-3.5" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem className="text-destructive" onClick={(e) => { e.stopPropagation(); deleteConversation(conv.id); }}>
                              <Trash2 className="h-3.5 w-3.5 mr-2" />Delete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    ))}
                  </div>
                )}
              </ScrollArea>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ========== MAIN CHAT AREA ========== */}
      <div className="flex-1 flex flex-col min-w-0 relative">
        {/* Top Bar */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-border flex-shrink-0">
          <div className="flex items-center gap-2">
            {!sidebarOpen && (
              <Button variant="ghost" size="sm" onClick={toggleSidebar} className="h-8 w-8 p-0">
                <PanelLeftOpen className="h-4 w-4" />
              </Button>
            )}
            <div>
              <h2 className="text-sm font-medium">
                {currentConversation ? currentConversation.title : 'New Conversation'}
              </h2>
              <p className="text-xs text-muted-foreground">
                {chatMode === 'project'
                  ? activeProject
                    ? `Project AI · ${activeProject.name}`
                    : 'Project AI · No project'
                  : 'AI Assistant · General'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {/* Chat Mode Toggle */}
            <ChatModeToggle />
            {/* Context Panel Toggle (only in project mode) */}
            {chatMode === 'project' && activeProject && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setContextPanelOpen(!isContextPanelOpen)}
                className={`h-8 gap-1.5 ${isContextPanelOpen ? 'bg-emerald-500/10 text-emerald-500' : ''}`}
              >
                <Code2 className="h-4 w-4" />
                <span className="text-xs hidden sm:inline">Files</span>
              </Button>
            )}
          </div>
        </div>

        {/* Context Chunks Display */}
        <ContextChunksDisplay />

        {/* Messages Area */}
        <ScrollArea className="flex-1 px-4 py-6">
          <div className="max-w-3xl mx-auto space-y-6">
            {showProjectSelector ? (
              <ProjectSelector />
            ) : showEmptyState ? (
              <div className="flex flex-col items-center justify-center h-[60vh] text-center">
                <div className="w-16 h-16 rounded-2xl bg-emerald-500/10 flex items-center justify-center mb-6">
                  {chatMode === 'project' ? <Database className="h-8 w-8 text-emerald-500" /> : <Sparkles className="h-8 w-8 text-emerald-500" />}
                </div>
                <h2 className="text-2xl font-bold mb-2">
                  {chatMode === 'project' ? 'Project-Aware AI' : 'How can I help you today?'}
                </h2>
                <p className="text-muted-foreground text-sm max-w-md mb-8">
                  {chatMode === 'project'
                    ? 'Ask questions about your codebase. The AI will find relevant files and code snippets to answer your questions.'
                    : 'Start a conversation with the AI assistant. Ask questions, get help with code, brainstorm ideas.'
                  }
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full max-w-lg">
                  {(chatMode === 'project'
                    ? [
                        { text: 'What does this project do?', icon: '🔍' },
                        { text: 'Find the main entry point', icon: '🚪' },
                        { text: 'List all API endpoints', icon: '📡' },
                        { text: 'Explain the architecture', icon: '🏗️' },
                      ]
                    : [
                        { text: 'Explain quantum computing', icon: '🔬' },
                        { text: 'Write a Python web scraper', icon: '💻' },
                        { text: 'Help me plan a project', icon: '📋' },
                        { text: 'Debug my React component', icon: '🐛' },
                      ]
                  ).map((suggestion) => (
                    <button
                      key={suggestion.text}
                      onClick={() => setInput(suggestion.text)}
                      className="flex items-center gap-3 px-4 py-3 rounded-xl border border-border hover:bg-muted transition-colors text-sm text-left"
                    >
                      <span className="text-lg">{suggestion.icon}</span>
                      <span className="text-muted-foreground">{suggestion.text}</span>
                    </button>
                  ))}
                </div>
              </div>
            ) : isLoadingMessages ? (
              <div className="space-y-4">
                {Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className={`flex gap-3 ${i % 2 === 0 ? 'flex-row-reverse' : ''}`}>
                    <Skeleton className="h-8 w-8 rounded-full" />
                    <Skeleton className="h-20 w-60 rounded-2xl" />
                  </div>
                ))}
              </div>
            ) : (
              <>
                {messages.map((msg) => (
                  <MessageBubble key={msg.id} message={msg} />
                ))}
                {isStreaming && streamingContent && (
                  <MessageBubble message={{
                    id: 'streaming',
                    conversationId: '',
                    role: 'assistant',
                    content: streamingContent,
                    tokensUsed: 0,
                    model: null,
                    latencyMs: 0,
                    createdAt: new Date().toISOString(),
                  }} />
                )}
                {isStreaming && !streamingContent && <TypingIndicator />}
              </>
            )}
            <div ref={messagesEndRef} />
          </div>
        </ScrollArea>

        {/* Input Area */}
        <div className="border-t border-border p-4">
          <div className="max-w-3xl mx-auto">
            <div className="relative flex items-end gap-2 rounded-xl border border-border bg-card p-2">
              {chatMode === 'project' && activeProject && (
                <Badge variant="outline" className="text-[9px] h-5 px-1.5 flex-shrink-0 bg-emerald-500/5 border-emerald-500/30 text-emerald-500 mb-1">
                  <Database className="h-3 w-3 mr-1" />
                  {activeProject.name}
                </Badge>
              )}
              <textarea
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={
                  chatMode === 'project'
                    ? activeProject
                      ? `Ask about ${activeProject.name}... (Shift+Enter for new line)`
                      : 'Upload a project first...'
                    : 'Type your message... (Shift+Enter for new line)'
                }
                className="flex-1 resize-none bg-transparent text-sm outline-none min-h-[40px] max-h-[120px] py-2 px-2 placeholder:text-muted-foreground"
                rows={1}
                disabled={isStreaming}
              />
              <Button
                onClick={sendMessage}
                disabled={!input.trim() || isStreaming}
                size="sm"
                className="bg-emerald-600 hover:bg-emerald-700 text-white h-9 w-9 p-0 flex-shrink-0"
              >
                {isStreaming ? (
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
              </Button>
            </div>
            <p className="text-[10px] text-muted-foreground text-center mt-2">
              {chatMode === 'project' && activeProject
                ? `Context: ${activeProject.fileCount} files · ${activeProject.chunkCount} chunks indexed`
                : 'NexusAI · AI Assistant'}
              {' · '}
              <button
                onClick={() => setContextPanelOpen(!isContextPanelOpen)}
                className="text-emerald-500 hover:underline"
              >
                {isContextPanelOpen ? 'Hide' : 'Show'} file explorer
              </button>
            </p>
          </div>
        </div>

        {/* ========== CONTEXT PANEL (right side, overlaid) ========== */}
        <AnimatePresence>
          {isContextPanelOpen && chatMode === 'project' && activeProject && (
            <motion.div
              initial={{ width: 0, opacity: 0 }}
              animate={{ width: 300, opacity: 1 }}
              exit={{ width: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="absolute right-0 top-0 bottom-0 border-l border-border bg-card/95 backdrop-blur-sm z-20 overflow-hidden"
            >
              <div className="w-[300px] h-full flex flex-col">
                <ContextPanel onExplainFile={handleExplainFile} onViewFile={handleViewFile} />
              </div>
              {/* File Viewer Overlay */}
              <AnimatePresence>
                {useChatStore.getState().isFileViewerOpen && <FileViewer />}
              </AnimatePresence>
            </motion.div>
          )}
        </AnimatePresence>

        {/* File Viewer (standalone, when context panel is closed) */}
        <AnimatePresence>
          {useChatStore.getState().isFileViewerOpen && !isContextPanelOpen && (
            <motion.div
              initial={{ x: 300, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: 300, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="absolute right-0 top-0 bottom-0 w-[500px] border-l border-border bg-background z-30"
            >
              <FileViewer />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

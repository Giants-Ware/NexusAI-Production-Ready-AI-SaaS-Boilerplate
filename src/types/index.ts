// ============ USER & AUTH ============

export interface User {
  id: string;
  email: string;
  name: string | null;
  role: 'USER' | 'ADMIN';
  avatar: string | null;
  isVerified: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  email: string;
  password: string;
  name?: string;
}

export interface AuthResponse {
  user: User;
  accessToken: string;
  refreshToken: string;
}

export interface RefreshRequest {
  refreshToken: string;
}

// ============ ORGANIZATION ============

export interface Organization {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  logo: string | null;
  ownerId: string;
  memberCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface OrgMember {
  id: string;
  userId: string;
  organizationId: string;
  role: 'OWNER' | 'ADMIN' | 'MEMBER';
  joinedAt: string;
  user: {
    id: string;
    name: string | null;
    email: string;
    avatar: string | null;
  };
}

export interface CreateOrgRequest {
  name: string;
  description?: string;
  slug?: string;
}

export interface UpdateOrgRequest {
  name?: string;
  description?: string;
  logo?: string;
}

// ============ AI / CHAT ============

export interface Conversation {
  id: string;
  userId: string;
  organizationId: string | null;
  title: string;
  model: string;
  createdAt: string;
  updatedAt: string;
  messages?: Message[];
  messageCount?: number;
}

export interface Message {
  id: string;
  conversationId: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  tokensUsed: number;
  model: string | null;
  latencyMs: number;
  createdAt: string;
}

export interface ChatRequest {
  message: string;
  conversationId?: string;
  model?: string;
  systemPrompt?: string;
  organizationId?: string;
}

export interface PromptTemplate {
  id: string;
  name: string;
  description: string | null;
  content: string;
  category: string | null;
  userId: string | null;
  organizationId: string | null;
  isPublic: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateTemplateRequest {
  name: string;
  content: string;
  description?: string;
  category?: string;
  isPublic?: boolean;
  organizationId?: string;
}

// ============ BILLING ============

export interface Subscription {
  id: string;
  userId: string;
  plan: 'FREE' | 'PRO';
  status: 'ACTIVE' | 'CANCELLED' | 'PAST_DUE';
  requestsUsed: number;
  requestsLimit: number;
  tokensUsed: number;
  tokensLimit: number;
  currentPeriodStart: string;
  currentPeriodEnd: string;
  createdAt: string;
  updatedAt: string;
}

export type PlanType = 'FREE' | 'PRO';

export const PLAN_LIMITS: Record<PlanType, { requests: number; tokens: number }> = {
  FREE: { requests: 50, tokens: 100000 },
  PRO: { requests: 1000, tokens: 5000000 },
};

// ============ USAGE ============

export interface UsageRecord {
  id: string;
  userId: string;
  organizationId: string | null;
  type: 'chat' | 'stream' | 'vision';
  model: string;
  tokensInput: number;
  tokensOutput: number;
  tokensTotal: number;
  latencyMs: number;
  endpoint: string | null;
  createdAt: string;
}

export interface UsageStats {
  totalRequests: number;
  totalTokens: number;
  averageLatency: number;
  requestsByType: Record<string, number>;
  tokensByDay: { date: string; tokens: number }[];
  requestsByDay: { date: string; requests: number }[];
}

// ============ ADMIN ============

export interface AdminStats {
  totalUsers: number;
  activeUsers: number;
  totalOrganizations: number;
  totalConversations: number;
  totalMessages: number;
  totalTokensUsed: number;
  averageLatency: number;
  usersByDay: { date: string; count: number }[];
  requestsByDay: { date: string; count: number }[];
  planDistribution: { plan: string; count: number }[];
}

export interface AdminUser {
  id: string;
  email: string;
  name: string | null;
  role: string;
  plan: string;
  requestCount: number;
  lastActive: string;
  createdAt: string;
}

// ============ FILE UPLOAD ============

export interface UploadedFile {
  id: string;
  userId: string;
  organizationId: string | null;
  filename: string;
  originalName: string;
  filepath: string;
  mimetype: string;
  size: number;
  createdAt: string;
}

// ============ CONTEXT-AWARE AI (RAG) ============

export interface Project {
  id: string;
  name: string;
  description: string | null;
  status: 'PROCESSING' | 'READY' | 'ERROR';
  fileCount: number;
  chunkCount: number;
  totalSize: number;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectFile {
  id: string;
  projectId: string;
  path: string;
  filename: string;
  extension: string;
  language: string | null;
  size: number;
  lineCount: number;
  content?: string | null;
  _count?: { chunks: number };
}

export interface ContextChunk {
  filePath: string;
  filename: string;
  language: string | null;
  startLine: number;
  endLine: number;
  score: number;
}

export interface ContextChatResponse {
  systemPrompt: string;
  contextChunks: ContextChunk[];
  conversationId?: string;
  projectId: string;
  message: string;
}

// ============ UI STATE ============

export type Page =
  | 'login'
  | 'register'
  | 'dashboard'
  | 'chat'
  | 'admin'
  | 'admin-users'
  | 'organizations'
  | 'billing'
  | 'settings'
  | 'not-found';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info' | 'warning';
  title: string;
  description?: string;
}

// ============ API ============

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
  code?: string;
}

// ============ CONTEXT-AWARE AI (RAG) ============

export interface Project {
  id: string;
  userId: string;
  name: string;
  description: string | null;
  status: 'PROCESSING' | 'READY' | 'ERROR';
  fileCount: number;
  chunkCount: number;
  totalSize: number;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectFile {
  id: string;
  projectId: string;
  userId: string;
  path: string;
  filename: string;
  extension: string | null;
  language: string | null;
  size: number;
  lineCount: number;
  createdAt: string;
  chunkCount?: number;
}

export interface CodeChunk {
  id: string;
  projectId: string;
  fileId: string;
  userId: string;
  content: string;
  startLine: number;
  endLine: number;
  tokenStr: string;
  createdAt: string;
  file?: {
    path: string;
    filename: string;
    language: string | null;
  };
}

export interface ContextChatRequest {
  message: string;
  conversationId?: string;
  projectId: string;
  fileId?: string;
  systemPrompt?: string;
}

export interface RetrievedChunk {
  content: string;
  filePath: string;
  filename: string;
  startLine: number;
  endLine: number;
  score: number;
  language: string | null;
}

export interface FileTreeNode {
  name: string;
  path: string;
  type: 'file' | 'directory';
  language?: string | null;
  children?: FileTreeNode[];
}

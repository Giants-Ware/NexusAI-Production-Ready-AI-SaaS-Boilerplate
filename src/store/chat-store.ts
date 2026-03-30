import { create } from 'zustand';
import type { Conversation, Message, Project, ProjectFile, ContextChunk } from '@/types';

interface ChatState {
  conversations: Conversation[];
  currentConversation: Conversation | null;
  messages: Message[];
  isLoadingMessages: boolean;
  isStreaming: boolean;
  streamingContent: string;
  activeModel: string;

  // Context-aware AI state
  chatMode: 'general' | 'project';
  activeProject: Project | null;
  projectFiles: ProjectFile[];
  lastContextChunks: ContextChunk[];
  isContextPanelOpen: boolean;
  selectedFile: ProjectFile | null;
  isFileViewerOpen: boolean;
  isUploadingProject: boolean;

  setConversations: (conversations: Conversation[]) => void;
  setCurrentConversation: (conversation: Conversation | null) => void;
  setMessages: (messages: Message[]) => void;
  addMessage: (message: Message) => void;
  updateLastAssistantMessage: (content: string) => void;
  setLoadingMessages: (loading: boolean) => void;
  setStreaming: (streaming: boolean) => void;
  appendStreamingContent: (content: string) => void;
  resetStreamingContent: () => void;
  setActiveModel: (model: string) => void;
  addConversation: (conversation: Conversation) => void;
  removeConversation: (id: string) => void;

  // Context-aware actions
  setChatMode: (mode: 'general' | 'project') => void;
  setActiveProject: (project: Project | null) => void;
  setProjectFiles: (files: ProjectFile[]) => void;
  setLastContextChunks: (chunks: ContextChunk[]) => void;
  setContextPanelOpen: (open: boolean) => void;
  toggleContextPanel: () => void;
  setSelectedFile: (file: ProjectFile | null) => void;
  setFileViewerOpen: (open: boolean) => void;
  setUploadingProject: (uploading: boolean) => void;
  addProject: (project: Project) => void;
  removeProject: (id: string) => void;
}

export const useChatStore = create<ChatState>()((set) => ({
  conversations: [],
  currentConversation: null,
  messages: [],
  isLoadingMessages: false,
  isStreaming: false,
  streamingContent: '',
  activeModel: 'default',

  // Context state defaults
  chatMode: 'general',
  activeProject: null,
  projectFiles: [],
  lastContextChunks: [],
  isContextPanelOpen: false,
  selectedFile: null,
  isFileViewerOpen: false,
  isUploadingProject: false,

  setConversations: (conversations) => set({ conversations }),
  setCurrentConversation: (conversation) => set({ currentConversation: conversation }),
  setMessages: (messages) => set({ messages }),
  addMessage: (message) => set((state) => ({ messages: [...state.messages, message] })),
  updateLastAssistantMessage: (content) =>
    set((state) => {
      const msgs = [...state.messages];
      for (let i = msgs.length - 1; i >= 0; i--) {
        if (msgs[i].role === 'assistant') {
          msgs[i] = { ...msgs[i], content };
          break;
        }
      }
      return { messages: msgs };
    }),
  setLoadingMessages: (loading) => set({ isLoadingMessages: loading }),
  setStreaming: (streaming) => set({ isStreaming: streaming }),
  appendStreamingContent: (content) =>
    set((state) => ({ streamingContent: state.streamingContent + content })),
  resetStreamingContent: () => set({ streamingContent: '' }),
  setActiveModel: (model) => set({ activeModel: model }),
  addConversation: (conversation) =>
    set((state) => ({ conversations: [conversation, ...state.conversations] })),
  removeConversation: (id) =>
    set((state) => ({
      conversations: state.conversations.filter((c) => c.id !== id),
      currentConversation:
        state.currentConversation?.id === id ? null : state.currentConversation,
    })),

  // Context-aware actions
  setChatMode: (mode) => set({ chatMode: mode }),
  setActiveProject: (project) => set({ activeProject: project, projectFiles: [], selectedFile: null }),
  setProjectFiles: (files) => set({ projectFiles: files }),
  setLastContextChunks: (chunks) => set({ lastContextChunks: chunks }),
  setContextPanelOpen: (open) => set({ isContextPanelOpen: open }),
  toggleContextPanel: () => set((s) => ({ isContextPanelOpen: !s.isContextPanelOpen })),
  setSelectedFile: (file) => set({ selectedFile: file }),
  setFileViewerOpen: (open) => set({ isFileViewerOpen: open }),
  setUploadingProject: (uploading) => set({ isUploadingProject: uploading }),
  addProject: (project) => set((state) => {
    const exists = state.activeProject?.id === project.id ? state.activeProject : null;
    return { activeProject: exists || project };
  }),
  removeProject: (id) => set((state) => ({
    activeProject: state.activeProject?.id === id ? null : state.activeProject,
    projectFiles: state.activeProject?.id === id ? [] : state.projectFiles,
    selectedFile: null,
  })),
}));

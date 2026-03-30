# NexusAI - Production-Ready AI SaaS Boilerplate

> Launch your AI product in days, not months. A comprehensive, open-source SaaS boilerplate with multi-model AI support, authentication, multi-tenancy, billing, and admin dashboard.

---

## 🚀 Overview

NexusAI is a **fully-featured AI SaaS boilerplate** built with modern web technologies. It provides everything you need to launch an AI-powered product quickly:

- 🔐 **JWT Authentication** with access & refresh tokens
- 🤖 **Multi-Model AI** with streaming responses (SSE)
- 🏢 **Multi-Tenancy** with organizations & role-based access
- 💳 **Billing System** with FREE/PRO plans & usage limits
- 📊 **Admin Dashboard** with analytics & user management
- 📁 **File Upload** with PDF/document support (RAG-ready)
- 🌙 **Dark/Light Theme** with responsive design
- 🐳 **Docker Ready** with docker-compose support

---

## 🏗 Architecture

```
┌──────────────────────────────────────────────────────┐
│                    FRONTEND (React)                    │
│  Next.js 16 + TypeScript + TailwindCSS + shadcn/ui   │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐ │
│  │   Auth   │ │AI Chat UI│ │Dashboard │ │  Admin   │ │
│  └────┬─────┘ └────┬─────┘ └────┬─────┘ └────┬─────┘ │
│       │             │            │             │       │
│  ┌────┴─────────────┴────────────┴─────────────┴────┐ │
│  │         Zustand State Management                 │ │
│  │     (auth-store, chat-store, ui-store)           │ │
│  └─────────────────────┬───────────────────────────┘ │
└────────────────────────┼─────────────────────────────┘
                         │ REST API / SSE
┌────────────────────────┼─────────────────────────────┐
│                    BACKEND (Next.js API)               │
│  ┌─────────────────────┴───────────────────────────┐ │
│  │              Auth Guard (JWT)                    │ │
│  └──┬──────────┬──────────┬──────────┬──────────┬──┘ │
│     │          │          │          │          │     │
│  ┌──┴──┐  ┌───┴───┐  ┌──┴───┐  ┌──┴───┐  ┌──┴───┐ │
│  │Auth │  │AI Chat│  │Orgs  │  │Admin │  │Billng│ │
│  │API  │  │API    │  │API   │  │API   │  │API   │ │
│  └──┬──┘  └───┬───┘  └──┬───┘  └──┬───┘  └──┬───┘ │
│     │         │         │         │         │      │
│  ┌──┴─────────┴─────────┴─────────┴─────────┴──┐   │
│  │         AI Provider Abstraction Layer         │   │
│  │     (z-ai-web-dev-sdk → LLM Integration)     │   │
│  └──────────────────────┬───────────────────────┘   │
│                         │                            │
│  ┌──────────────────────┴───────────────────────┐   │
│  │         Prisma ORM (SQLite/PostgreSQL)         │   │
│  └──────────────────────────────────────────────┘   │
└──────────────────────────────────────────────────────┘
```

---

## 📁 Project Structure

```
nexusai/
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── admin/          # Admin endpoints (stats, users)
│   │   │   ├── ai/             # AI endpoints (chat, stream, conversations, templates)
│   │   │   ├── auth/           # Auth endpoints (register, login, refresh)
│   │   │   ├── billing/        # Billing endpoints (subscription, usage)
│   │   │   ├── organizations/  # Organization CRUD
│   │   │   ├── upload/         # File upload
│   │   │   └── users/          # User profile
│   │   ├── layout.tsx
│   │   ├── page.tsx            # Main SPA entry
│   │   └── globals.css
│   ├── components/
│   │   ├── admin/              # Admin dashboard page
│   │   ├── auth/               # Login/Register page
│   │   ├── billing/            # Billing & usage page
│   │   ├── chat/               # AI Chat interface
│   │   ├── dashboard/          # Main dashboard
│   │   ├── layout/             # App layout, sidebar, topbar
│   │   ├── organizations/      # Organization management
│   │   └── ui/                 # shadcn/ui components
│   ├── lib/
│   │   ├── ai-provider.ts      # AI abstraction layer (z-ai-web-dev-sdk)
│   │   ├── api-response.ts     # Standardized API responses
│   │   ├── api.ts              # Authenticated fetch helper
│   │   ├── auth-guard.ts       # JWT auth middleware
│   │   ├── auth.ts             # JWT & bcrypt utilities
│   │   ├── db.ts               # Prisma client
│   │   └── utils.ts            # General utilities
│   ├── store/
│   │   ├── auth-store.ts       # Auth state (Zustand + persist)
│   │   ├── chat-store.ts       # Chat state
│   │   └── ui-store.ts         # UI state (navigation, theme, toasts)
│   ├── types/
│   │   └── index.ts            # TypeScript types for all entities
│   └── hooks/                  # Custom React hooks
├── prisma/
│   ├── schema.prisma           # Database schema (10 models)
│   └── seed.ts                 # Seed script with demo data
├── Dockerfile                  # Multi-stage Docker build
├── docker-compose.yml          # App + PostgreSQL + Redis
└── package.json
```

---

## 🔑 Database Schema

10 models covering all SaaS requirements:

| Model | Purpose |
|-------|---------|
| **User** | User accounts with roles (USER/ADMIN) |
| **RefreshToken** | JWT refresh token storage |
| **Organization** | Multi-tenant workspaces |
| **OrganizationMember** | Org membership with roles (OWNER/ADMIN/MEMBER) |
| **Conversation** | AI chat conversations |
| **Message** | Individual messages with token tracking |
| **PromptTemplate** | Reusable AI prompt templates |
| **Subscription** | Billing plans (FREE/PRO) with limits |
| **UsageRecord** | AI usage analytics (tokens, latency) |
| **UploadedFile** | File upload metadata (PDF, images) |

---

## 📡 API Endpoints

### Authentication
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/register` | Register new user |
| POST | `/api/auth/login` | Login with email/password |
| POST | `/api/auth/refresh` | Refresh access token |
| GET | `/api/users/me` | Get current user profile |

### AI Chat
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/ai/chat` | Send message, get complete response |
| POST | `/api/ai/stream` | **SSE streaming** for real-time responses |
| GET | `/api/ai/conversations` | List conversations (paginated) |
| GET | `/api/ai/conversations/:id` | Get conversation with messages |
| DELETE | `/api/ai/conversations/:id` | Delete conversation |
| GET | `/api/ai/templates` | List prompt templates |
| POST | `/api/ai/templates` | Create prompt template |

### Organizations
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/organizations` | List user's organizations |
| POST | `/api/organizations` | Create organization |
| GET | `/api/organizations/:id` | Get org with members |
| PUT | `/api/organizations/:id` | Update organization |
| DELETE | `/api/organizations/:id` | Delete organization |

### Admin
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/admin/stats` | System-wide statistics |
| GET | `/api/admin/users` | List users (paginated, searchable) |

### Billing
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/billing/subscription` | Get current subscription |
| PUT | `/api/billing/subscription` | Change plan (FREE/PRO) |
| GET | `/api/billing/usage` | Get usage history |

### Upload
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/upload` | Upload file (PDF, images, etc.) |

---

## 🧠 AI Provider Design

```
AIProvider Interface
├── chat(options) → { content, usage }
└── stream(options) → AsyncGenerator<AIStreamChunk>

Implementation:
└── AIService (z-ai-web-dev-sdk)
    ├── Multi-turn conversations
    ├── System prompt support
    ├── Token estimation
    └── Streaming with SSE
```

The AI abstraction layer supports extending to additional providers (Ollama, OpenAI, etc.) through a factory pattern.

---

## 🚀 Quick Start

### Prerequisites
- Node.js 20+
- Bun (recommended) or npm

### Installation

```bash
# Clone and install
cd nexusai
bun install

# Set up database
bun run db:push
bun run db:generate

# Seed demo data
bunx tsx prisma/seed.ts

# Start development
bun run dev
```

### Demo Accounts

After seeding, use these accounts:

| Account | Email | Password | Role |
|---------|-------|----------|------|
| Admin | `admin@nexusai.dev` | `admin123456` | ADMIN |
| Demo | `demo@nexusai.dev` | `password123` | USER |
| User | `user2@example.com` | `password123` | USER |

---

## 🐳 Docker Deployment

```bash
# Build and start all services
docker-compose up -d

# View logs
docker-compose logs -f app

# Stop
docker-compose down
```

Includes:
- **App** (Next.js on port 3000)
- **PostgreSQL** (port 5432)
- **Redis** (port 6379)

---

## ✨ Features

### Authentication
- [x] JWT access + refresh tokens
- [x] Password hashing (bcrypt)
- [x] Email/password registration
- [x] Persistent login (Zustand + localStorage)
- [x] Automatic token refresh
- [x] Role-based access control (USER, ADMIN)

### AI Module
- [x] Multi-turn conversations
- [x] SSE streaming responses
- [x] Chat history persistence
- [x] Prompt templates
- [x] Token usage tracking
- [x] Context window management (last 20 messages)

### Multi-Tenancy
- [x] Organizations / workspaces
- [x] Member roles (OWNER, ADMIN, MEMBER)
- [x] Org-scoped conversations
- [x] Org-level permissions

### Billing
- [x] FREE & PRO plans
- [x] Request limits per plan
- [x] Token limits per plan
- [x] Usage meters with progress bars
- [x] Plan upgrade/downgrade

### Admin Dashboard
- [x] System statistics
- [x] User management table
- [x] Search & pagination
- [x] Plan distribution chart
- [x] Requests over time chart

### UI/UX
- [x] Dark/Light theme toggle
- [x] Responsive design (mobile-first)
- [x] Collapsible sidebar navigation
- [x] Loading skeletons
- [x] Toast notifications
- [x] Animated page transitions
- [x] Error handling throughout

### DevOps
- [x] Docker support
- [x] Docker Compose (app + postgres + redis)
- [x] Seed script with demo data
- [x] ESLint code quality
- [x] TypeScript strict mode

---

## 🛠 Tech Stack

| Category | Technology |
|----------|-----------|
| Framework | Next.js 16 (App Router) |
| Language | TypeScript 5 |
| Styling | Tailwind CSS 4 |
| Components | shadcn/ui (New York style) |
| Icons | Lucide React |
| State | Zustand + persist |
| Database | Prisma ORM (SQLite/PostgreSQL) |
| Auth | JWT (jsonwebtoken + bcryptjs) |
| AI | z-ai-web-dev-sdk |
| Charts | Recharts |
| Animations | Framer Motion |
| Markdown | react-markdown |
| Containerization | Docker + Docker Compose |

---

## 📋 Roadmap

- [ ] OpenAI provider integration
- [ ] Ollama (local model) support
- [ ] WebSocket real-time collaboration
- [ ] Redis caching & rate limiting
- [ ] S3-compatible file storage
- [ ] RAG pipeline (document ingestion)
- [ ] Stripe payment integration
- [ ] Email verification flow
- [ ] Password reset
- [ ] API key management
- [ ] Swagger/OpenAPI docs
- [ ] Unit & integration tests
- [ ] CI/CD pipeline

---

## 📄 License

MIT License - feel free to use this for your projects!

---

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Submit a pull request

All contributions are welcome!

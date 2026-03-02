# Dreampoint Project Planning - Instant Gantt Charts from Documents

## Overview
Dreampoint Project Planning is an ultra-minimal web app that converts uploaded documents (run sheets, project plans, event schedules) into interactive Gantt chart timelines. It uses AI to automatically extract tasks, roles, durations, and dependencies from natural language documents.

## Architecture
- **Frontend**: React + Vite + Tailwind CSS + shadcn/ui components
- **Backend**: Express.js with email/password auth (passport-local + bcryptjs)
- **AI**: OpenAI (via Replit AI Integrations) for document parsing
- **Storage**: In-memory (MemStorage for projects), PostgreSQL for auth (users + sessions)
- **Auth**: Email/password signup and login backed by PostgreSQL. Sessions stored in PostgreSQL via connect-pg-simple.
- **Routing**: wouter for client-side routing

## User Flow
1. Homepage is fully anonymous drag-and-drop — no login required
2. User uploads a doc or pastes text, AI generates a Gantt chart immediately
3. Homepage has "Log in" and "Sign up" buttons in the top-right nav
4. Auth dialog appears with email/password form (login or register mode toggle)
5. On the project page, clicking a task to edit prompts login if not authenticated
6. Shared links are public for viewing; editing requires login
7. All logged-in users can edit any project (collaborative)

## Key Features
- Drag-and-drop file upload (.xlsx, .xls, .csv, .docx, .txt, .md) or paste text
- AI-powered extraction of tasks, timelines, roles, dependencies
- Two-phase AI flow: analyze for missing info, then generate
- Interactive Gantt chart with day-based timeline, zoom, tooltips, collapsible groups
- Task status tracking (planning/in-progress/almost-done/complete) with emoji indicators
- Editable task details (name, assignee, status, dates) with save to server
- Multi-project sidebar for switching between projects
- Email/password signup and login
- Shareable links (public viewing, editing requires login)
- Export to PDF, PNG, CSV

## File Structure
```
shared/schema.ts          - Zod schemas and types for GanttTask/GanttProject
shared/models/auth.ts     - Drizzle schema for users and sessions tables
server/auth.ts            - Re-exports auth setup from replit_integrations/auth/
server/replit_integrations/auth/replitAuth.ts - Passport-local strategy, session config
server/replit_integrations/auth/routes.ts     - POST /api/auth/register, login, logout, GET /api/auth/user
server/replit_integrations/auth/storage.ts    - Auth DB queries (getUser, getUserByEmail, createUser)
server/replit_integrations/auth/index.ts      - Re-exports
server/db.ts              - PostgreSQL database connection (drizzle-orm)
server/routes.ts          - API routes (analyze, generate, get project, update task)
server/storage.ts         - In-memory storage for projects
server/openai.ts          - OpenAI client for AI document parsing
client/src/App.tsx        - Router (no auth protection on homepage)
client/src/hooks/use-auth.ts - useAuth hook with login/register/logout mutations
client/src/pages/home.tsx - Landing page with drag-drop upload, text paste, auth dialog
client/src/pages/project.tsx - Gantt chart view with sidebar, editable tasks, auth dialog
client/src/components/gantt-chart.tsx - Interactive Gantt chart component
client/src/components/task-detail-panel.tsx - Editable task detail sidebar
client/src/components/assignee-legend.tsx - Color-coded assignee legend
client/src/components/project-sidebar.tsx - Multi-project sidebar
```

## API Endpoints
- `POST /api/auth/register` - Create account (email, password, firstName)
- `POST /api/auth/login` - Login (email, password)
- `POST /api/auth/logout` - Logout
- `GET /api/auth/user` - Get current authenticated user
- `POST /api/analyze-file` - Upload file for AI analysis (anonymous OK)
- `POST /api/analyze` - Submit text for AI analysis (anonymous OK)
- `POST /api/generate` - Generate Gantt chart from text (anonymous OK)
- `GET /api/projects` - List all projects (summaries)
- `GET /api/projects/:shareId` - Get project by share ID (public)
- `PATCH /api/projects/:shareId/tasks/:taskId` - Update a task (requires auth)

## Dependencies
- mammoth: .docx file parsing
- xlsx: Excel (.xlsx, .xls) and CSV file parsing
- multer: File upload handling
- react-dropzone: Drag-and-drop file uploads
- html2canvas + jspdf: PDF/image export
- date-fns: Date manipulation for timeline rendering
- openai: AI document parsing (via Replit AI Integrations)
- passport + passport-local: Local auth strategy
- bcryptjs: Password hashing
- express-session + connect-pg-simple: Session storage in PostgreSQL
- drizzle-orm + drizzle-kit: Database ORM and migrations

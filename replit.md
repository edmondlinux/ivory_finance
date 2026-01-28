# Ivory Finance Banking Application

## Overview

Ivory Finance is a modern personal finance and banking application built as a full-stack TypeScript project. It provides users with account management, transaction tracking, fund transfers, card management, and withdrawal capabilities. The application follows a mobile-first design approach with a Revolut-inspired clean UI aesthetic.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
- **Framework**: React 18 with TypeScript
- **Routing**: Wouter (lightweight React router)
- **State Management**: TanStack React Query for server state, React Context for auth state
- **Styling**: Tailwind CSS with shadcn/ui component library (New York style variant)
- **Animations**: Framer Motion for page transitions and micro-interactions
- **Charts**: Recharts for spending visualizations
- **Form Handling**: React Hook Form with Zod validation

The frontend follows a pages-based structure with reusable components. Key pages include Dashboard, Cards, Payments, History, and Profile. The UI uses a mobile-first bottom navigation pattern.

### Backend Architecture
- **Runtime**: Node.js with Express
- **Language**: TypeScript (ESM modules)
- **Build Tool**: esbuild for server bundling, Vite for client
- **Session Management**: express-session with connect-pg-simple for PostgreSQL session storage

The server handles API routes under `/api/*` and serves the static frontend in production. In development, Vite middleware provides hot module replacement.

### Data Storage
- **Database**: PostgreSQL
- **ORM**: Drizzle ORM with drizzle-zod for schema validation
- **Schema Location**: `shared/schema.ts` (shared between client and server)

Database tables include:
- `users` - User accounts with username (email/phone), password, email, phone
- `transactions` - Financial transactions with amount, type, category, status
- `accounts` - User bank accounts with balance and account details
- `withdrawals` - Withdrawal requests with bank details and status
- `user_settings` - Per-user configuration for deposits and withdrawals

### Authentication
- **Strategy**: Passport.js with Local Strategy
- **Password Hashing**: bcryptjs
- **Session Storage**: PostgreSQL-backed sessions via connect-pg-simple

### API Design
- Routes defined in `shared/routes.ts` with Zod schemas for type-safe request/response validation
- RESTful endpoints for transactions, accounts, dashboard stats, and user management
- Input validation using Zod schemas shared between client and server

### Key Design Patterns
- Shared types between frontend and backend via `@shared/*` path alias
- Type-safe API contracts using Zod schemas
- Storage abstraction layer (`server/storage.ts`) for database operations
- Query invalidation pattern for real-time data updates

## External Dependencies

### Database
- **PostgreSQL**: Primary database, connection via `DATABASE_URL` environment variable
- Database migrations managed via Drizzle Kit (`db:push` command)

### UI Component Libraries
- **shadcn/ui**: Pre-built accessible components (Radix UI primitives)
- **Lucide React**: Icon library

### Development Tools
- **Vite**: Frontend build tool with HMR
- **Replit Plugins**: Runtime error overlay, cartographer, dev banner (development only)

### Session Storage
- **connect-pg-simple**: PostgreSQL session store for Express sessions

### Environment Variables Required
- `DATABASE_URL`: PostgreSQL connection string
- `SESSION_SECRET`: Secret for session encryption (defaults to fallback in development)
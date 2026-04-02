# Inko

Inko is a collaborative whiteboard built with Next.js, React, Prisma, PostgreSQL, Redis, Auth.js, and Socket.IO. It focuses on sketch-first collaboration: shapes, arrows, freehand drawing, text, presence cursors, room sharing, autosave, and live room sync on an infinite canvas.

## Features

- Real-time collaborative canvas with Socket.IO
- Presence avatars and live cursor locations
- Infinite canvas with pan and zoom controls
- Shapes: rectangle, ellipse, diamond, line, arrow, freehand, text
- Text editing with wrapping, resizing, and toolbox font-size controls
- Shape-aware selection and resize behavior
- Live room hydration for previously saved elements
- Autosave to PostgreSQL through Prisma
- Google sign-in with protected dashboard and room routes
- App-level light and dark mode

## Stack

- Next.js 16.2.1
- React 19
- TypeScript
- Tailwind CSS v4
- Auth.js / NextAuth
- Prisma + PostgreSQL
- Redis + Socket.IO Redis adapter
- Rough.js for hand-drawn rendering

## Local setup

### 1. Install dependencies

```bash
npm install
```

### 2. Start Postgres and Redis

```bash
docker compose up -d
```

This project includes:

- PostgreSQL on `localhost:5432`
- Redis on `localhost:6379`

### 3. Configure environment variables

Create a `.env` file in the project root.

Minimum values:

```bash
DATABASE_URL="postgresql://inko:inko_dev@localhost:5432/inko?schema=public"
REDIS_URL="redis://localhost:6379"

AUTH_SECRET="replace-this-with-a-long-random-secret"
AUTH_GOOGLE_ID="your-google-oauth-client-id"
AUTH_GOOGLE_SECRET="your-google-oauth-client-secret"

NEXT_PUBLIC_APP_URL="http://localhost:3000"
HOSTNAME="localhost"
PORT="3000"
```

Notes:

- `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET` are required because authentication uses the Google provider in [lib/auth.ts](/Users/hrishikeshpatel/Desktop/Folder/projects/inko/lib/auth.ts).
- `NEXT_PUBLIC_APP_URL` should match the browser URL you use locally.
- The Socket.IO client now connects to the page origin at runtime, but keeping `NEXT_PUBLIC_APP_URL` aligned is still a good idea for the rest of the app.

### 4. Push the Prisma schema

If this is your first run, create the database tables:

```bash
npx prisma db push
```

You can also inspect the schema in [prisma/schema.prisma](/Users/hrishikeshpatel/Desktop/Folder/projects/inko/prisma/schema.prisma).

### 5. Run the app

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Available scripts

```bash
npm run dev
npm run build
npm run start
npm run lint
npm run prisma:generate
npm run prisma:migrate
```

Important:

- `npm run dev` starts the custom Node server in [server.mjs](/Users/hrishikeshpatel/Desktop/Folder/projects/inko/server.mjs), not the default `next dev` process.
- If you change realtime server code in `server.mjs`, restart the dev server.

## How the app is structured

- [app](/Users/hrishikeshpatel/Desktop/Folder/projects/inko/app): routes, pages, API handlers
- [components](/Users/hrishikeshpatel/Desktop/Folder/projects/inko/components): canvas UI, toolbar, theme toggle, presence UI
- [hooks/useSocket.ts](/Users/hrishikeshpatel/Desktop/Folder/projects/inko/hooks/useSocket.ts): client-side realtime connection and latency measurement
- [lib/canvas](/Users/hrishikeshpatel/Desktop/Folder/projects/inko/lib/canvas): canvas types, history, hit testing, rendering helpers
- [server.mjs](/Users/hrishikeshpatel/Desktop/Folder/projects/inko/server.mjs): custom Next.js + Socket.IO server
- [prisma](/Users/hrishikeshpatel/Desktop/Folder/projects/inko/prisma): database schema and Prisma config

## Realtime flow

- Clients join a room over Socket.IO.
- Existing room elements are sent to new joiners.
- Canvas updates are broadcast live while drawing, moving, resizing, and editing text.
- Elements are also autosaved to Postgres for persistence.
- Redis is used for the Socket.IO adapter when available; if Redis is unavailable, the app still runs in single-instance mode.

## Authentication

- Sign-in is handled with Google via Auth.js.
- `/dashboard` and `/room/*` require authentication.
- Room membership is created automatically when a signed-in user opens a shared room.

## Current product areas

- Landing page with project overview and latency badge
- Dashboard for room creation and access
- Shared whiteboard room with realtime collaboration
- Dark/light theme toggle across public and app pages

## Verification

Production build:

```bash
npm run build
```

This should generate Prisma Client and complete a full Next.js production build.

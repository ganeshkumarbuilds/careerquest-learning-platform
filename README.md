# CareerQuest - Gamified Learning Platform

## Overview

CareerQuest is a full-stack gamified learning platform that helps students prepare for careers through structured roadmaps, quizzes, AI-powered tools, internships, and job recommendations.

## Features

- User Authentication (JWT)
- Career Roadmaps
- Daily Lectures
- AI Career Advisor
- AI Quiz Generator
- AI Mock Interview
- Resume ATS Checker
- XP & Level System
- Badges & Achievements
- Leaderboard
- Daily Missions
- Internship Recommendations
- Job Recommendations

## Tech Stack

### Frontend
- React.js
- React Router
- Tailwind CSS
- Axios

### Backend
- Node.js
- Express.js
- PostgreSQL on Neon, Sequelize with the `pg` driver, and Umzug migrations
- JWT Authentication

### AI
- Groq API (Llama Models)

## Installation

### Backend

In `server/.env`, set `DATABASE_URL` to the full PostgreSQL connection string from the CareerQuest Neon branch (including its TLS settings), and set `JWT_SECRET`. AI features also use `GROQ_API_KEY`. Configure the same values in the Render backend environment. Keep credentials out of Git. Use Node.js 22.13+ or 24.

For an approved fresh installation, run these commands from the repository root:

```bash
cd server
npm ci
npm run migrate
npm run seed
npm start
```

Only the explicit migration command creates tables and records migration versions. Normal startup and seeding check schema readiness and exit if migrations are pending. The fresh migration creates empty application tables. The seed command populates roadmaps and their ordered lecture topics, jobs, internships and daily missions in one transaction. Repeating the command skips unchanged records and preserves their IDs. Users are created through registration. The API defaults to port 5000.

### Database structure

Users, roadmaps, jobs, internships, and daily missions have their own tables. Roadmap topics reference their roadmap and retain their display order. Each certificate references its user, with one award per career. Deleting a parent cascades to its topics or certificates. Unique constraints protect registered email addresses and catalog entries. Catalogs and certificate histories follow insertion order. The leaderboard ranks by XP and uses registration order for ties. Progress updates lock the user row while applying rewards. The API continues to expose string `_id` values and nested arrays.

### Frontend

```bash
cd client
npm ci
npm run dev
```

The development server proxies API requests to port 5000. Set `VITE_API_URL` to override the API address for development or production.

For daily development with an initialized database, run `npm run dev` in two terminals, one in `server` and one in `client`. Open the local URL printed by Vite. Use a separate development database or Neon branch for work that creates accounts or changes progress.

### Deployment settings

| Setting | Render web service | Vercel frontend |
| --- | --- | --- |
| Root directory | `server` | `client` |
| Install and build | Build command `npm ci` | Vite preset, install `npm ci`, build `npm run build` |
| Start or output | Start command `npm start`, platform-provided `PORT` | Output directory `dist` |
| Environment | `DATABASE_URL`, `JWT_SECRET`, and `GROQ_API_KEY` for AI features | `VITE_API_URL` set at build time to the Render HTTPS origin followed by `/api` |

Keep database credentials, signing secrets and provider keys on the backend. Render can use `/` for its HTTP health check. Apply pending migrations explicitly before starting a release that requires them. The initialized CareerQuest database already has the initial migration and catalog.

Vercel must build from `client` so it picks up `client/vercel.json`. Its SPA rewrite serves the React entry point for direct navigation to `/register` and other client routes. Production API requests go to the Render origin configured in the client build.

### Verification

Run `npm run lint` and `npm run build` in `client`. Run `npm test` in `server`. Set `TEST_DATABASE_URL` to a dedicated PostgreSQL test database before running the server tests. Tests create and remove a private schema.

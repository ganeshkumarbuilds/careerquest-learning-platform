# CareerQuest — AI-Powered Gamified Career Learning Platform

**Learn smarter. Build skills. Track your progress. Prepare for your career.**

CareerQuest is a full-stack career development platform that helps students prepare for professional opportunities through structured learning roadmaps, AI-powered tools, gamified progress tracking, and job and internship recommendations.

🌐 **Live application:** https://careerquest-frontend.vercel.app/  
📦 **Repository:** https://github.com/ganeshkumarbuilds/careerquest-learning-platform

---

## Table of Contents

- [Overview](#overview)
- [Features](#features)
- [Technology Stack](#technology-stack)
- [Application Architecture](#application-architecture)
- [Database Design](#database-design)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
- [Environment Variables](#environment-variables)
- [Database Setup](#database-setup)
- [Running Locally](#running-locally)
- [Deployment](#deployment)
- [Testing](#testing)
- [Security and Reliability](#security-and-reliability)
- [Author](#author)

---

## Overview

CareerQuest brings career preparation tools into one platform. Users can follow structured roadmaps, work through learning topics and daily missions, practise with AI-generated quizzes and mock interviews, analyze resumes, and discover job and internship opportunities.

A gamification system encourages consistent learning through experience points (XP), levels, badges, achievements, and leaderboard rankings.

The project combines a React frontend, a Node.js and Express backend, a PostgreSQL database hosted on Neon, and AI capabilities powered by the Groq API.

## Features

### Career Learning
- Structured career roadmaps.
- Ordered learning topics within each roadmap.
- Daily learning missions.
- Progress-oriented learning experience.

### AI-Powered Career Tools
- **AI Career Advisor** — career guidance and learning assistance.
- **AI Quiz Generator** — generates quizzes to support knowledge assessment.
- **AI Mock Interview** — helps users practise interview questions.
- **Resume ATS Checker** — analyzes resume content and provides ATS-oriented feedback.

### Gamification
- XP and level progression.
- Badges and achievements.
- Leaderboard rankings.
- Daily missions and learning rewards.

### Career Opportunities
- Internship recommendations.
- Job recommendations.

### User Accounts
- User registration and login.
- JWT-based authentication.
- Protected application routes.

---

## Technology Stack

| Area | Technologies |
|---|---|
| Frontend | React.js, React Router, Tailwind CSS, Axios |
| Backend | Node.js, Express.js |
| Database | PostgreSQL, Neon |
| ORM | Sequelize |
| PostgreSQL Driver | `pg` |
| Migrations | Umzug |
| Authentication | JSON Web Tokens (JWT) |
| AI Integration | Groq API, Llama models |
| Frontend Deployment | Vercel |
| Backend Deployment | Render |

---

## Application Architecture

The React client communicates with the Express REST API. The backend handles application logic, authentication, database operations, and requests to the Groq API for AI-powered features.

```mermaid
flowchart TD
    U[User] --> FE[React Frontend]
    FE -->|HTTP / REST API| BE[Node.js + Express Backend]
    BE -->|Sequelize + pg| DB[(PostgreSQL on Neon)]
    BE -->|AI requests| AI[Groq API / Llama Models]
```

---

## Database Design

CareerQuest uses PostgreSQL hosted on Neon. Sequelize is used for database operations, and Umzug manages schema migrations.

| Entity | Purpose |
|---|---|
| Users | Registered user accounts and learning progress |
| Roadmaps | Career learning roadmaps |
| Roadmap Topics | Ordered topics belonging to roadmaps |
| Jobs | Job opportunity catalog |
| Internships | Internship opportunity catalog |
| Daily Missions | Daily learning and engagement tasks |
| Certificates | Certificates associated with users |

### Data Integrity and Behavior

- Foreign-key relationships connect dependent records.
- Roadmap topics retain their display order.
- Unique constraints protect registered email addresses and catalog entries.
- Deleting a parent record cascades to its dependent topics or certificates where configured.
- Catalog seeding runs in a transaction.
- Re-running the seed command skips unchanged records and preserves their IDs.
- Leaderboard ranking uses XP, with registration order used to break ties.
- Progress updates lock the user row while rewards are applied.
- The API continues to expose string `_id` values and nested arrays for compatibility with the application.

---

## Project Structure

The repository contains separate frontend and backend applications:

```text
careerquest-learning-platform/
├── client/
│   ├── public/
│   ├── src/
│   ├── package.json
│   └── vercel.json
│
├── server/
│   ├── migrations/
│   ├── package.json
│   └── ...
│
├── .gitignore
└── README.md
```

This is a high-level view. Refer to the repository for the complete current directory structure.

---

## Getting Started

### Prerequisites

- Node.js **22.13 or later**, or Node.js 24.
- npm.
- Access to a PostgreSQL database (the project uses Neon).
- A Groq API key for AI-powered features.

### 1. Clone the Repository

```bash
git clone https://github.com/ganeshkumarbuilds/careerquest-learning-platform.git
cd careerquest-learning-platform
```

### 2. Install Backend Dependencies

```bash
cd server
npm ci
```

### 3. Configure Backend Environment Variables

Create a `server/.env` file. See [Environment Variables](#environment-variables) for the required values.

### 4. Prepare the Database

From the `server` directory, run the migration and seed commands in order:

```bash
npm run migrate
npm run seed
```

The migration command creates the application tables and records the applied migration versions. The seed command inserts the initial catalog data.

**Important:** Normal application startup and seeding check schema readiness. Apply pending migrations explicitly with `npm run migrate`; do not assume that starting the server creates or updates the schema.

### 5. Start the Backend

```bash
npm start
```

The API defaults to port `5000`.

### 6. Install and Start the Frontend

Open a second terminal from the repository root:

```bash
cd client
npm ci
npm run dev
```

Open the local URL printed by Vite.

---

## Environment Variables

### Backend — `server/.env`

```env
DATABASE_URL=your_postgresql_connection_string
JWT_SECRET=your_secure_random_jwt_secret
GROQ_API_KEY=your_groq_api_key
```

Use the complete PostgreSQL connection string from your Neon branch, including its required TLS settings.

### Frontend — `client/.env`

```env
VITE_API_URL=http://localhost:5000/api
```

The development server proxies API requests to port `5000`. `VITE_API_URL` can be used to override the API address for development or production.

### Environment Variable Notes

- Replace all example values with your own credentials.
- Keep database credentials, JWT secrets, and provider API keys private.
- Never commit `.env` files or expose backend secrets in frontend code.
- Configure production variables in the hosting providers' environment settings.

---

## Database Setup

For a fresh database, run these commands from the `server` directory:

```bash
npm run migrate
npm run seed
```

The initial migration creates empty application tables. The seed command populates the catalog data, including roadmaps, ordered roadmap topics, jobs, internships, and daily missions.

User accounts are created through the registration flow; the seed process does not create users.

For development, use a separate Neon branch or development database. Avoid running experiments against production data.

---

## Running Locally

Start the backend and frontend in separate terminals.

**Terminal 1 — Backend**

```bash
cd server
npm start
```

**Terminal 2 — Frontend**

```bash
cd client
npm run dev
```

For daily development with an initialized database, use the development scripts defined by each package:

```bash
# In the server directory
npm run dev
```

```bash
# In the client directory
npm run dev
```

Open the local URL provided by Vite.

---

## Deployment

CareerQuest uses Vercel for the frontend, Render for the backend, and Neon for PostgreSQL.

### Backend — Render

| Setting | Value |
|---|---|
| Root Directory | `server` |
| Build Command | `npm ci` |
| Start Command | `npm start` |
| Health Check Path | `/` |

Configure these environment variables in the Render service:

```env
DATABASE_URL=your_neon_database_url
JWT_SECRET=your_secure_random_jwt_secret
GROQ_API_KEY=your_groq_api_key
```

Use the port supplied by the hosting platform.

### Frontend — Vercel

| Setting | Value |
|---|---|
| Root Directory | `client` |
| Framework Preset | Vite |
| Install Command | `npm ci` |
| Build Command | `npm run build` |
| Output Directory | `dist` |

Set the frontend environment variable:

```env
VITE_API_URL=https://your-render-backend-origin/api
```

Replace the example origin with the actual HTTPS origin of your deployed Render backend.

### Deployment Notes

- Set Vercel's root directory to `client` so the frontend build uses `client/vercel.json`.
- The configured SPA rewrite supports direct navigation to client-side routes such as `/register`.
- `VITE_API_URL` is read during the frontend build, so redeploy the frontend after changing it.
- Apply required database migrations explicitly before deploying a release that depends on schema changes.
- Keep database credentials and AI provider keys on the backend.

---

## Testing

### Frontend Checks

Run from the `client` directory:

```bash
npm run lint
npm run build
```

### Backend Tests

Run from the `server` directory:

```bash
npm test
```

Set `TEST_DATABASE_URL` to a dedicated PostgreSQL test database before running the backend tests:

```env
TEST_DATABASE_URL=your_dedicated_test_database_url
```

The test suite creates and removes a private schema. Use a dedicated test database and never point test configuration at production data.

---

## Security and Reliability

- JWT-based authentication and protected routes.
- Backend environment variables for sensitive credentials.
- PostgreSQL relational constraints and foreign keys.
- Explicit, versioned database migrations.
- Transaction-based catalog seeding.
- Row locking when applying user progress rewards.
- A dedicated test schema for backend tests.

---

## Author

**Ganesh Kumar Chavala**  
B.Tech — Computer Science and Engineering (AI & ML)  
Java Backend Developer | AI/ML Engineer

- **GitHub:** https://github.com/ganeshkumarbuilds
- **LinkedIn:** https://www.linkedin.com/in/ganeshchavala
- **Portfolio:** https://portfolio-ten-pink-aenzzw7g2e.vercel.app/
- **LeetCode:** https://leetcode.com/u/ZUjDIVDQ1Q/

---

<p align="center">
  Built with curiosity, consistency, and a passion for technology.
</p>

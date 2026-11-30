# CareerQuest — AI-Powered Career Learning Platform

A full-stack career development platform that helps students build job-ready skills through structured learning roadmaps, interactive assessments, AI-powered career tools, and progress tracking.

**Built with Java 17, Spring Boot, React, PostgreSQL, and AI integration.**

<p align="center">
  <a href="YOUR_LIVE_DEMO_URL">Live Demo</a> •
  <a href="https://github.com/ganeshkumarbuilds/careerquest-learning-platform">Source Code</a> •
  <a href="https://www.linkedin.com/in/ganeshchavala">LinkedIn</a>
</p>

---

## Overview

CareerQuest is a full-stack learning and career guidance application designed to help students navigate their professional development journey.

Instead of relying on disconnected learning resources, students can follow structured career roadmaps, complete lectures and quizzes, monitor their learning progress, earn experience points, and work toward certificates.

The platform also integrates AI-powered tools for career guidance, résumé feedback, and mock interview preparation.

**The project demonstrates practical experience in:**
- Java backend development with Spring Boot.
- REST API design and integration.
- PostgreSQL database management.
- React-based frontend development.
- Authentication and protected application functionality.
- AI service integration.
- Application deployment and environment configuration.

## Key Features

### 1. Career Roadmaps & Learning Management
- Structured learning roadmaps for different career paths.
- Organized lectures and learning tasks.
- Track completed learning activities.
- Monitor progress throughout the learning journey.

### 2. Gamified Learning System
- Earn XP by completing learning activities.
- Track learning achievements.
- Unlock badges and work toward certificates.
- View leaderboard rankings.

### 3. AI-Powered Career Tools
- **AI Career Advisor:** Get career-related guidance.
- **AI Quiz Generation:** Generate quizzes to evaluate knowledge.
- **Mock Interview:** Practice interview questions and receive feedback.
- **Résumé Review:** Analyze résumés and receive improvement suggestions.

### 4. Career Opportunities
- Job recommendations.
- Internship recommendations.
- Internship application tracking.

### 5. Authentication & User Progress
- User registration and login.
- Secure password hashing using BCrypt.
- JWT-based authentication.
- Persistent learning progress.
- Protected backend functionality.

---

## Technology Stack

| Layer | Technologies |
|---|---|
| Backend | Java 17, Spring Boot 3 |
| Frontend | React, Vite, JavaScript |
| Database | PostgreSQL |
| Database Access | Spring JDBC |
| Authentication | JWT, Spring Security Crypto, BCrypt |
| AI Integration | OpenRouter API |
| Build Tools | Maven, npm |
| Deployment | Render, Vercel |
| Version Control | Git, GitHub |

---

## Architecture

CareerQuest follows a frontend-backend architecture:

```text
                ┌─────────────────────┐
                │     React Client    │
                │   React + Vite      │
                └──────────┬──────────┘
                           │
                           │ REST API (/api)
                           ▼
                ┌─────────────────────┐
                │    Spring Boot      │
                │     Java 17         │
                └──────────┬──────────┘
                           │
              ┌────────────┴────────────┐
              ▼                         ▼
     ┌─────────────────┐      ┌─────────────────┐
     │   PostgreSQL    │      │  OpenRouter API │
     │ User & Progress │      │   AI Services   │
     │     Data        │      │                 │
     └─────────────────┘      └─────────────────┘
```

**Application flow:**
1. React handles the user interface and client-side interactions.
2. Axios communicates with the backend through REST API endpoints.
3. Spring Boot handles authentication, business logic, and application services.
4. Spring JDBC communicates with PostgreSQL.
5. AI-related functionality integrates with external AI services through OpenRouter.

---

## Backend Engineering Highlights

The backend is built using Java 17 and Spring Boot, with an emphasis on reliable API behavior and persistent application data.

Key implementation areas include:

- RESTful API development using Spring MVC.
- JWT-based authentication and authorization.
- BCrypt password hashing.
- PostgreSQL integration using Spring JDBC.
- Transactional learning-progress updates.
- Persistent XP and activity tracking.
- Database migration and catalog initialization support.
- AI provider integration and error handling.
- Configurable deployment environments.

---

## Project Structure

```text
careerquest-learning-platform/
│
├── client/
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── configs/
│   │   └── data/
│   ├── public/
│   └── package.json
│
├── server/
│   ├── src/
│   │   └── main/
│   │       ├── java/
│   │       │   └── app/
│   │       └── resources/
│   ├── migrations/
│   └── pom.xml
│
├── Dockerfile
├── render.yaml
└── README.md
```

---

## Running Locally

### Prerequisites

- JDK 17 or newer
- Maven 3.9+
- Node.js 22.13+
- PostgreSQL database

### 1. Clone the repository

```bash
git clone https://github.com/ganeshkumarbuilds/careerquest-learning-platform.git

cd careerquest-learning-platform
```

### 2. Configure backend environment variables

Configure the following values in `server/.env`:

```env
DATABASE_URL=your_postgresql_connection_uri
JWT_SECRET=your_jwt_secret
OPENROUTER_API_KEY=your_openrouter_api_key
PORT=5000
```

Optional configuration:

```env
CLIENT_ORIGINS=your_allowed_frontend_origins
OPENROUTER_MODEL=openrouter/free
```

Keep credentials private. Never commit `.env` files or API keys.

### 3. Start the backend

```bash
cd server

mvn package

java -jar target/careerquest-1.0.0.jar
```

The backend runs on port `5000` by default.

### 4. Start the frontend

Open another terminal:

```bash
cd client

npm ci

npm run dev
```

Open the local URL displayed by Vite.

The frontend development server forwards `/api` requests to the Spring Boot backend.

---

## Database & Existing Data

CareerQuest uses PostgreSQL to persist user accounts, learning progress, activity history, and certificates.

The application supports existing initialized databases and includes maintenance tools for initializing a new database.

For a new, empty database only, run the existing migration and seed tools from the `server` directory:

```bash
npm ci

npm run migrate

npm run seed
```

Use the existing database and JWT secret when replacing an existing deployment.

---

## Testing & Quality Checks

The project includes backend, integration, and frontend verification workflows.

**Backend tests:**

```bash
cd server

mvn test
```

**Database compatibility tests:**

Build the application, install test dependencies, and configure a dedicated PostgreSQL test database:

```bash
mvn package

npm ci

npm test
```

Set `TEST_DATABASE_URL` to the dedicated test database before running the integration suite.

**Frontend checks:**

```bash
cd client

npm run lint

npm run build
```

---

## Deployment

CareerQuest uses a separate deployment setup for the backend and frontend.

| Component | Platform |
|---|---|
| Spring Boot Backend | Render |
| React Frontend | Vercel |
| Database | PostgreSQL / Neon |
| AI Integration | OpenRouter |

The backend is packaged and deployed using Docker.

The frontend is built using Vite and deployed from the `client` directory.

The frontend communicates with the backend through same-origin `/api` requests, which are forwarded to the Render service.

---

## Future Improvements

- Expand career roadmap coverage.
- Add more personalized learning recommendations.
- Improve AI-based learning feedback.
- Introduce additional assessment and progress analytics.
- Expand job and internship discovery features.

---

## About the Developer

**Ganesh Kumar Chavala**

B.Tech — Computer Science and Engineering (AI & ML)  
Aspiring Java Backend Developer | Full-Stack Developer | AI/ML Engineer

I enjoy building practical software applications that combine backend engineering, modern frontend technologies, databases, and AI integrations.

### Connect With Me

- **GitHub:** https://github.com/ganeshkumarbuilds
- **LinkedIn:** https://www.linkedin.com/in/ganeshchavala
- **Portfolio:** https://portfolio-ten-pink-aenzzw7g2e.vercel.app/
- **LeetCode:** https://leetcode.com/u/ZUjDIVDQ1Q/

---

<p align="center">
  <b>Built with Java, React, PostgreSQL, and a passion for solving real-world problems.</b>
</p>
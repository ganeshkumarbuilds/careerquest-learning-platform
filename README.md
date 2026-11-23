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
- MongoDB Atlas
- Mongoose
- JWT Authentication

### AI
- Groq API (Llama Models)

## Installation

### Backend

```bash
cd server
npm ci
npm start
```

Use Node.js 22.13+ or 24. Set `MONGODB_URI` and `JWT_SECRET` in `server/.env`. AI features also require `GROQ_API_KEY`. The API defaults to port 5000.

### Frontend

```bash
cd client
npm ci
npm run dev
```

The development server proxies API requests to port 5000. Set `VITE_API_URL` to override the API address for development or production.

### Verification

Run `npm run lint` and `npm run build` in `client`. Run `npm test` in `server`. The integration tests start an isolated MongoDB instance and require a MongoDB test binary on first run.

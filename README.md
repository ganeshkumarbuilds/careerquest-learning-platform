# CareerQuest

CareerQuest is a career learning app built with Java 17, Spring Boot, React, and PostgreSQL. Students follow career roadmaps, complete lectures and quizzes, earn XP, and track their progress toward certificates. Career tools include job and internship recommendations, résumé feedback, and mock interviews.

## Run locally

Use a JDK 17 or newer, Maven 3.9+, and Node.js 22.13+ for the Vite frontend. From the repository root, start the API in one terminal.

```sh
cd server
mvn package
java -jar target/careerquest-1.0.0.jar
```

The server reads the existing `server/.env` when started from the repository root or the server directory. Environment variables supplied by the host override file values.

| Backend setting | Purpose |
| --- | --- |
| `DATABASE_URL` | Existing PostgreSQL or Neon connection URI, including its TLS settings |
| `JWT_SECRET` | Keep the existing value so signed login sessions remain valid |
| `OPENROUTER_API_KEY` | Required for generating AI responses |
| `PORT` | API port, defaults to 5000 |
| `CLIENT_ORIGINS` | Additional comma-separated allowed origins or patterns. Production and the configured Vercel preview are allowed by default |
| `OPENROUTER_MODEL` | Optional model override, defaults to `openrouter/free` |

Start the client in a second terminal.

```sh
cd client
npm ci
npm run dev
```

Open the URL printed by Vite. The dev server forwards `/api` to `http://127.0.0.1:5000`. Set `API_PROXY_TARGET` when running the API on a different port.

## Existing databases

Start the Java backend with the same database URL and JWT secret used by the previous service. Startup checks the existing tables and migration ledger. It makes no schema or catalog changes. Spring JDBC reads the original string IDs, bcrypt credentials, activity history, and certificates. Progress updates lock the learner's row inside a transaction.

For a **new, empty database only**, the existing maintenance tools can initialize the same schema and populate the learning catalogs. Run these commands from `server` after configuring the new database URL.

```sh
npm ci
npm run migrate
npm run seed
```

## Build and deploy

On Render, deploy the repository using the root `render.yaml` Blueprint, or create a Web Service with **Docker** as its language. Leave Root Directory and Docker Command empty. The root Dockerfile builds the Java API and packages the shared roadmap catalog. Supply `DATABASE_URL`, `JWT_SECRET`, and `OPENROUTER_API_KEY` in the backend service environment. Use the existing initialized database and signing secret when replacing a service.

If Render assigns a new backend hostname, update the API destination in `client/vercel.json` or set `VITE_API_URL` before redeploying the frontend.

Build the backend with `mvn package` in `server`. Run the resulting executable JAR on a Java host and use `GET /` as its health check. No Node.js runtime is required to serve the API.

Build the frontend with `npm ci` and `npm run build` in `client`. Serve `client/dist` with SPA fallback routing. The client uses same-origin `/api` by default. For separate frontend and backend hosts, set `VITE_API_URL` to the Java backend's HTTPS URL ending in `/api` before building the client.

## Verify

- `mvn test` in `server` checks progression rules, document extraction, and quiz grading.
- `npm test` in `server` runs the PostgreSQL compatibility suite. Build the JAR first, install the test dependencies with `npm ci`, and set `TEST_DATABASE_URL` to a dedicated PostgreSQL test database. The suite creates and removes private schemas and starts a local mock AI provider.
- `npm run lint` and `npm run build` in `client` check the frontend. The browser regressions in `client/test/browser_regressions.py` run against a local Vite server with Python Playwright and Edge.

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

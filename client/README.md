# CareerQuest frontend

The React client uses Vite and Tailwind CSS. Run the Java API and configure PostgreSQL as described in the [project setup](../README.md).

From this directory, install the locked dependencies and start the development server.

```sh
npm ci
npm run dev
```

Vite proxies requests under `/api` to `http://127.0.0.1:5000`. Set `API_PROXY_TARGET` before starting Vite to use a different backend origin.

Run `npm run lint` and `npm run build` to check and build the client. On Vercel, set the project root to `client`. Its rewrite sends all same-origin `/api` requests to the Render backend before serving frontend routes. When moving the backend, update the upstream in `vercel.json`. For other static hosts, configure an equivalent proxy or set `VITE_API_URL` to the full backend URL including `/api` before building.

The browser regression suite exercises protected routes using mocked API responses. With Python Playwright, Microsoft Edge, and a running Vite server, run `python test/browser_regressions.py http://localhost:5173`.

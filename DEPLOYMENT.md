# Beast Movies Deployment

## Run Locally

Install Node.js 18 or newer, then run:

```bash
npm start
```

Open:

```text
http://localhost:5173/
```

Admin:

```text
http://localhost:5173/admin/
```

Default login:

```text
admin / beast123
```

## Deploy To A Live Server

Use a host that can run Node.js, such as Render, Railway, Fly.io, a VPS, cPanel Node.js app, or another Node-capable hosting provider.

Use these settings:

```text
Build command: none
Start command: npm start
Port: use the PORT environment variable from the host
```

The server listens on `0.0.0.0` and uses `process.env.PORT`, so it works on live hosting platforms.

## Important

VS Code Live Server, GitHub Pages, Netlify static deploys, and other static-only hosts cannot run `server.js`. On those hosts the public pages can load, but admin server features like save-to-JSON and file upload will not persist.

For the admin panel to work fully, deploy with `server.js` running.

If your host has an ephemeral filesystem, admin edits and uploaded files can disappear after a redeploy or restart. Use a VPS/cPanel Node app/persistent disk for this JSON-file setup, or move the data to a database later.

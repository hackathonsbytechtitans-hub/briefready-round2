# BriefReady — Round 2 MVP

A client–freelancer workflow for turning project requests into clear, editable briefs.

## Run locally

Requires Node.js 20 or later.

```bash
cd frontend
npm ci
npm run dev
```

## Deploy to GitHub Pages

This repository includes a GitHub Actions workflow that builds the frontend and publishes it to GitHub Pages.

1. Push the project folder to a GitHub repository on the `main` branch.
2. In the repository, open **Settings → Pages** and set the publishing source to **GitHub Actions**.
3. The workflow runs on each push to `main`. Find the published URL in **Actions → Deploy BriefReady to GitHub Pages** or **Settings → Pages**.

You can also start a deployment manually from the repository’s **Actions** tab.

## Build locally

```bash
cd frontend
npm ci
npm run build
```

The deployable site is generated in `frontend/dist`.

## Data and privacy

This MVP has no backend. Project requests are stored in the browser’s local storage, so they are available only in that browser on that device. GitHub Pages serves the static app; it does not make project data shared between clients and freelancers or provide server-side storage. Do not enter sensitive or private client information in this demo.

The brief extractor is rule-based and does not connect to an LLM.

# BriefReady — Round 2 MVP

BriefReady helps clients and freelancers turn an initial project request into an agreed brief, then organize approved work around a clear timeline.

> **Deployment:** The latest theme selection, project timelines, downloadable tracking keys, standalone order progress page, and product explainer page are included in the current GitHub Pages build.

## How the workflow works

1. **Choose a theme.** On opening the workspace, choose Light or Dark. The choice is saved in the browser, and the workspace header also has a control to switch themes later.
2. **Send a client request.** Enter the project name, client name, optional email, original request, and expected time period. Select a preferred delivery date when choosing **Specific date**.
3. **Watch the request send.** The submit action starts a three-second thunderstorm with a brief vibration effect. A paper envelope then follows a curved path from the submit button, followed by a paper-style **Request sent** confirmation.
4. **Prepare the brief.** The freelancer reviews the original wording and can shape the draft into confirmed requirements, unclear points, missing decisions, deliverables, and questions for the client.
5. **Review and approve.** The client reviews the brief, requests changes if needed, or approves it. Approval creates a project reference.
6. **Track the approved order.** The client can open **Track your order** in a separate progress window. It shows the overall completion percentage, milestone dates and statuses, expected delivery date, and tracking key.
7. **Manage the timeline.** The freelancer dashboard groups approved projects by the client’s expected period and due dates. Freelancers can edit the schedule, reorganize milestone dates, add or remove milestones, and mark each milestone Planned, In progress, or Complete.

## Features

- **Branded loading intro:** A large BRIEF READY title zooms into the workspace.\n- **What BriefReady does page:** Linked from the main navigation and theme choice screen, this page explains the idea, the problem it addresses, the complete client–freelancer workflow, and the value for both sides.
- **Light and Dark themes:** Choose a theme before entering the workspace and switch it at any time from the header.
- **Client and Freelancer views:** Switch between demo roles in the same browser.
- **Request time period:** Choose Under 2 weeks, 2–4 weeks, 1–2 months, Specific date, or Flexible. A delivery date is requested for Specific date.
- **Animated request delivery:** A three-second thunderstorm and vibration effect lead into a curved paper-envelope flight and the Request sent confirmation.
- **Editable project brief:** Review confirmed requirements, unclear requirements, missing decisions, deliverables, and client questions. The original request remains visible for context.\n- **Freelancer discovery questions:** Prompts cover delivery estimates and milestones, advance and milestone payments, final balance timing, audience, creative direction, references, assets, approvals, and feedback.
- **Client confirmation:** The client can request changes or approve the brief.
- **Project reference:** Approval generates a unique reference token that can be copied, looked up, or downloaded as a `.txt` tracking key with the project name, key, and a direct link to its progress page.
- **Client order tracking:** Approved clients can open a dedicated **Track your order** progress page in a separate window. It displays completion progress, milestone statuses and dates, expected delivery, and the tracking key.
- **Freelancer timeline dashboard:** View approved project timelines, progress, expected delivery, and upcoming milestones in date order.
- **Milestone management:** Edit milestone names and dates, update status, add or remove milestones, change the expected time period, and reorganize dates.
- **Sample request:** Load example project text to explore the workflow.

## Timeline behavior

The request’s expected time period is used to create an initial milestone schedule. The preset periods use a 14-day, 28-day, or 60-day planning window; a specific date anchors the schedule to that date. Flexible schedules start without assigned due dates. Freelancers can adjust or reorganize the generated schedule after approval.

## Run locally

Requires Node.js 20 or later.

```bash
cd frontend
npm ci
npm run dev
```

## Build locally

```bash
cd frontend
npm ci
npm run build
```

The deployable site is generated in `frontend/dist`.

## Deploy to GitHub Pages

This repository includes a GitHub Actions workflow that builds the frontend and publishes it to GitHub Pages.

1. Push the project folder to a GitHub repository on the `main` branch.
2. In the repository, open **Settings → Pages** and set the publishing source to **GitHub Actions**.
3. The workflow runs on each push to `main`. Find the published URL in **Actions → Deploy BriefReady to GitHub Pages** or **Settings → Pages**.

You can also start a deployment manually from the repository’s **Actions** tab.

## Data and privacy

This MVP has no backend. Project requests, approvals, timelines, and theme preference are stored in the browser’s local storage. They are available only in that browser on that device, so the demo role switch does not synchronize data between separate clients and freelancers or across devices. GitHub Pages serves the static app and does not provide server-side storage. Do not enter sensitive or private client information in this demo.

The brief extractor uses rule-based checks to draft the brief; it does not connect to an LLM.

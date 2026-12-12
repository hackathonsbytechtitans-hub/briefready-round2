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

- **Branded loading intro:** A large BRIEF READY title zooms into the workspace.
- **What BriefReady does page:** Linked from the main navigation and theme choice screen, this page explains the idea, the problem it addresses, the complete client–freelancer workflow, and the value for both sides.
- **Light and Dark themes:** Choose a theme before entering the workspace and switch it at any time from the header.
- **Client and Freelancer views:** Switch between demo roles in the same browser.
- **Request time period:** Choose Under 2 weeks, 2–4 weeks, 1–2 months, Specific date, or Flexible. A delivery date is requested for Specific date.
- **Animated request delivery:** A three-second thunderstorm and vibration effect lead into a curved paper-envelope flight and the Request sent confirmation.
- **Editable project brief:** Review confirmed requirements, unclear requirements, missing decisions, deliverables, and client questions. The original request remains visible for context.
- **Freelancer discovery questions:** Prompts cover delivery estimates and milestones, advance and milestone payments, final balance timing, audience, creative direction, references, assets, approvals, and feedback.
- **Client confirmation:** The client can request changes or approve the brief.
- **Project reference:** Approval generates a unique reference token that can be copied, looked up, or downloaded as a `.txt` tracking key with the project name, key, and a direct link to its progress page.
- **Client order tracking:** Approved clients can open a dedicated **Track your order** progress page in a separate window. It displays completion progress, milestone statuses and dates, expected delivery, and the tracking key.
- **Freelancer timeline dashboard:** View approved project timelines, progress, expected delivery, and upcoming milestones in date order.
- **Milestone management:** Edit milestone names and dates, update status, add or remove milestones, change the expected time period, and reorganize dates.
- **Sample request:** Load example project text to explore the workflow.

## Timeline behavior

The request’s expected time period is used to create an initial milestone schedule. The preset periods use a 14-day, 28-day, or 60-day planning window; a specific date anchors the schedule to that date. Flexible schedules start without assigned due dates. Freelancers can adjust or reorganize the generated schedule after approval.


## Major product workflow included in this build

- **Request-specific discovery:** Client prompts cover goal, audience, pages/features, creative direction, references, assets, deadline, budget, feedback, and approval. A small set of request keywords adds web, brand, and commerce questions where relevant.
- **Client answers and follow-ups:** Clients can answer in the project view. The demo flags blank answers and common vague phrases to create freelancer follow-ups, then shows those answers beside the original request.
- **Evidence-based brief draft:** The original client wording remains visible while rule-based checks sort statements into confirmed, unclear, and missing information. The freelancer edits the deliverables and questions before sending the brief.
- **Delivery and payment proposal:** The freelancer enters an estimated delivery and payment schedule, such as an advance, milestone payments, and a final balance. Both are displayed in the approval review.
- **Approval gate:** The client can ask for changes or approve the proposed brief and commercial terms. Approval creates a project tracking key and a first draft task plan.
- **Plan and progress:** Freelancers can edit daily task dates, effort estimates, and status as well as public milestones. The tracking page displays milestone completion and recent activity.

## Product concept and implementation boundary

The concept covers client and freelancer workspaces, small teams, tailored clarification, evidence-linked requirements, mutual approval, deadline-aware planning, shared milestones, progress visibility, notifications, version history, PDF export, and analytics. This repository currently delivers a browser-based single-device prototype of the main request-to-approval-to-tracking flow.

The live app stores projects in local storage. Question prompts and brief checks use deterministic starter rules based on the request text. It has no account authentication, private invitation links, backend API, hosted database, real-time cross-device sync, or server-side file storage. GitHub Pages only serves the static frontend. Do not use the demo for sensitive client data.

## Suggested next phases

1. Add a hosted API, database, authentication, and expiring private client invitations.
2. Improve the clarification engine with source-linked evidence, validated outputs, and a reviewable change history.
3. Add server-sent or WebSocket updates, notifications, and multi-user activity history.
4. Add brief version comparison, PDF export, and project analytics.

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

The brief drafter uses deterministic text checks to keep requirements and unresolved decisions visible.

# BriefReady — Round 2 MVP

BriefReady helps clients and freelancers turn an initial project request into an agreed brief, then organize approved work around a clear timeline.

The repository includes the theme selection, project timeline, downloadable tracking key, standalone order progress page, and product explainer page. Shared accounts require the Supabase setup below; without it, the site runs as a single-browser demo.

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
- **Email accounts:** When Supabase is configured, sign in or create an account with a one-time email link.
- **Private shared projects:** Project data is stored in Supabase and available to the owner and invited accounts across devices.
- **Role-based membership:** Each project membership is stored as Client or Freelancer. The database only returns projects for the signed-in user, and server functions check the member role before saving changes.
- **Private invitations:** The project owner creates a seven-day invitation link for a specific email and role, then shares that link directly. It can be accepted only by a signed-in account with the matching email, and it can only be used once.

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

BriefReady turns an initial client request into a jointly reviewed brief, then carries the approved scope into a delivery plan and progress view. The main request-to-approval-to-tracking flow works in demo mode without a backend. With Supabase configured, it uses authenticated shared project storage and private role-based membership.

The app has two modes. When `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are both configured, it requires email sign-in and reads project data from Supabase. When neither is configured, it runs in a single-browser demo and uses local storage. If only one is present, the app displays a setup error and does not silently save data to demo storage. The browser build never contains the Supabase service-role secret.

Shared projects require the database migration and three Supabase Edge Functions documented below. The database uses row-level security for project membership. The `save-project` function enforces role-specific updates; invitation functions create hashed, expiring tokens and accept them only for the invited email. Invitations are copied and shared by the project owner; the app does not send invitation email. Demo mode stores requests locally and should not be used for sensitive client data.

The clarification questions and draft brief checks use deterministic starter rules based on request text. Supabase sharing is not real-time; collaborators see saved data after loading or refreshing the project view. Invitations are generated as private, expiring links for manual sharing; the app does not send email.

## Enable shared accounts and projects

1. The hosted `BriefReady` project is in the Mumbai region. Its database schema is created by `supabase/migrations/20261218032509_shared_projects_20261218.sql`; the RLS policy and index tune-up is recorded in `supabase/migrations/20261218032807_rls_policy_initplan_fix.sql`.
2. In **Authentication → URL Configuration**, set the Site URL to `https://hackathonsbytechtitans-hub.github.io/briefready-round2/` and add these redirect URLs: `https://hackathonsbytechtitans-hub.github.io/briefready-round2/**`, `http://localhost:5173/**`, and `http://127.0.0.1:5173/**`. The magic-link sign-in flow needs these destinations allowlisted.
3. The three JWT-protected Edge Functions are `create-project-invitation`, `accept-project-invitation`, and `save-project`. The hosted functions are deployed; their CORS allowlist contains the GitHub Pages and local development origins. Supabase supplies server-side URL and service-role environment variables to Edge Functions; the service-role key is never placed in the browser build.
4. The GitHub Pages workflow contains the Supabase URL and **publishable** client key. Publishable keys are designed to be included in browser applications; row-level security protects the data. Do not replace it with a service-role key. On local development, copy `frontend/.env.example` to `frontend/.env.local` and fill in the same URL and publishable key.
5. Once the Site URL and redirect URLs are saved, sign in with email. Create a client request, open its brief, create a private participant invitation, and share the link with the exact email address entered. The invitee signs in with that address to accept the invitation.

The Supabase backend is provisioned and the Pages workflow is configured. Until the Site URL and redirect allowlist are saved, email sign-in may redirect to the wrong destination. If local environment variables are absent, local development uses demo mode.

## Remaining product work

1. Configure and deploy the Supabase project, functions, and GitHub Actions public client settings to enable cross-device collaboration on the hosted site.
2. Add brief version history, change comparisons, and decision/conflict records.
3. Add an estimate- and dependency-aware delivery planner that accounts for freelancer availability and client review time, then reschedules and notifies both sides when work slips.
4. Add real-time updates and email notifications.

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

## Verify locally

The Playwright end-to-end suite covers the request-to-approval-to-tracking demo journey, invalid requests, malformed local storage recovery, and incomplete cloud configuration.

```bash
cd frontend
npm ci
npm run test:e2e
```

## Deploy to GitHub Pages

This repository includes a GitHub Actions workflow that builds the frontend and publishes it to GitHub Pages.

1. Push the project folder to a GitHub repository on the `main` branch.
2. In the repository, open **Settings → Pages** and set the publishing source to **GitHub Actions**.
3. The workflow runs on each push to `main`. Find the published URL in **Actions → Deploy BriefReady to GitHub Pages** or **Settings → Pages**.

You can also start a deployment manually from the repository’s **Actions** tab.

## Data and privacy

This MVP has no backend. Project requests, approvals, timelines, and theme preference are stored in the browser’s local storage. They are available only in that browser on that device, so the demo role switch does not synchronize data between separate clients and freelancers or across devices. GitHub Pages serves the static app and does not provide server-side storage. Do not enter sensitive or private client information in this demo.

The brief drafter uses deterministic text checks to keep requirements and unresolved decisions visible.

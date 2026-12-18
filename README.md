# BriefReady

**BriefReady helps a client and freelancer agree on project scope before work begins, then keep the approved brief and delivery progress in one workspace.**

Live demo: [hackathonsbytechtitans-hub.github.io/briefready-round2](https://hackathonsbytechtitans-hub.github.io/briefready-round2/)

BriefReady is a hackathon prototype focused on the early stages of freelance work: collecting a request, clarifying details, proposing a brief, agreeing on it, and tracking the work. It is not yet a freelancer marketplace or a payment platform.

## What users can do

### Client

- Sign in with an email link or enter the one-time code sent to the email address.
- Submit a project name, original request, and expected delivery period or target date.
- Answer project-specific questions in the workspace.
- Review the freelancer's proposed scope, deliverables, estimate, and payment terms.
- Request changes or approve the brief.
- Revisit the shared project and check its milestones, schedule, and activity.
- Use a tracking reference to find the project, subject to project access permissions.

### Freelancer

- Review the client's original request and an editable brief draft.
- See confirmed requirements, unclear wording, missing decisions, suggested deliverables, and follow-up questions.
- Ask follow-up questions and review the client's answers.
- Prepare and revise the project brief, estimate, payment terms, and milestones.
- After approval, organize tasks, due dates, estimated effort, dependencies, and progress.
- Invite a client or freelancer to a project using a private invitation link.

### Shared workflow

1. The client submits a project request.
2. BriefReady creates an initial brief draft and suggested questions from the request.
3. The freelancer reviews the scope, asks for missing information, and proposes deliverables, an estimate, payment terms, and a schedule.
4. The client answers questions and reviews the proposal.
5. The client requests revisions or approves the brief. The freelancer can revise and resubmit it.
6. Approval creates a project tracking reference and a first task plan.
7. The freelancer updates project tasks and milestones; authorized participants can check progress and activity.

BriefReady keeps the original request available beside the evolving brief. It also records brief versions so participants can revisit prior decisions.

## Current feature set

- Client and freelancer workspace views.
- Light and dark themes.
- Project request form with expected time period and optional target date.
- Rule-based brief drafting that sorts request details into confirmed, unclear, and missing items.
- Request-specific discovery questionnaire, with extra prompts for common website, brand, and commerce requests.
- Client answers and freelancer follow-up questions.
- Editable deliverables, estimates, and payment terms.
- Client review, change requests, and approval.
- Brief version history.
- Tracking key and project progress view.
- Milestone planner with dates, estimated work hours, dependencies, and statuses.
- Daily task plan with dates, effort estimates, and progress statuses.
- Scheduling estimates that account for freelancer availability and client review time.
- Recent project activity.
- Private invitations with role assignment and an expiry period.
- First-run workflow guide and a product overview page.
- Downloadable tracking-key text file.
- Playwright end-to-end test script for the demo workflow and configuration edge cases.

## What the brief generator does

The first brief is a **draft for people to review**, not an AI-generated contract or an automatically verified specification. The app uses deterministic text checks and keyword-based question suggestions to flag vague wording, likely missing decisions, and relevant follow-up topics. The freelancer and client are responsible for correcting and agreeing on the final brief.

## Data, sign-in, and project access

BriefReady has two operating modes:

### Cloud mode

When both `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are configured, users sign in through Supabase Auth. Project records are stored in Supabase and can be accessed across devices by authenticated, authorized project members.

A project owner can invite another participant and choose a Client or Freelancer role. The invite link is bound to the invited email, expires after seven days, and can be accepted once. The owner shares the invitation link directly; the app does not send invitation emails. Project access is enforced with database row-level security and server-side role checks.

The tracking reference helps identify a project. It is not a password and does not bypass authentication or project membership.

### Local demo mode

When neither Supabase setting is present, BriefReady stores projects in the browser's `localStorage`. This is useful for exploring the workflow on one device, but data does not sync to another browser or device. Do not use local demo mode for sensitive client information.

If only one Supabase setting is present, the app shows a configuration error rather than silently switching to local storage.

Email is used for account sign-in and verification. The project brief is stored in the BriefReady workspace, not in the user's Gmail inbox. The current workflow does not provide a built-in real-time chat or automatic project email updates.

## Technical architecture

- **Frontend:** React, TypeScript, Vite, and Lucide icons.
- **Hosting:** GitHub Pages serves the static frontend. GitHub Actions installs dependencies, runs the TypeScript/Vite production build, and deploys the generated `frontend/dist` folder.
- **Authentication:** Supabase Auth email link and one-time-code verification.
- **Database:** Supabase PostgreSQL. The `projects` table stores the project payload and owner; `project_members` associates authenticated users with a project and role; `project_invitations` stores expiring, hashed invitation tokens.
- **Authorization:** PostgreSQL row-level security restricts project reads. The save function applies role-specific write checks.
- **Server functions:** Supabase Edge Functions handle project saves, invitation creation, and invitation acceptance.

### Main project data

A project contains its title, original request, client details, timeline, status, brief, client answers, follow-up questions, estimate, payment terms, milestones, daily tasks, activity, approval state, tracking key, and brief-version snapshots.

### Edge Functions

- `save-project`: validates the signed-in project participant and role before saving project updates.
- `create-project-invitation`: creates a project invitation for an email address and role.
- `accept-project-invitation`: validates and accepts an invitation for the matching authenticated email.

The browser uses only the Supabase publishable/anonymous key. Never put a Supabase service-role key in frontend code or the GitHub Pages build.

## Known limitations

- The questionnaire and brief draft rely on starter rules, not a language model or human verification.
- The client and freelancer collaborate through structured project fields and activity; there is no live chat thread.
- Project changes are not a real-time collaborative editor. Participants may need to reload to see another user's latest saved changes.
- Invitation links are shared manually; the app does not email invitations.
- There is no public freelancer search, marketplace, portfolio or review system, contract workflow, payment processing, escrow, invoice handling, or dispute resolution.
- Local demo data stays in the current browser. Cross-device use requires cloud mode and the correct project account or invitation.
- This is a prototype. Validate access rules, email delivery, and the full two-account workflow before using it for real client work.

## Run locally

Requires Node.js 20 or later.

```bash
cd frontend
npm ci
npm run dev
```

To enable shared cloud storage locally, copy `frontend/.env.example` to `frontend/.env.local` and set:

```env
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-publishable-or-anon-key
```

Do not commit `.env.local` or place service-role secrets in frontend variables.

## Build and test

```bash
cd frontend
npm ci
npm run build
npm run test:e2e
```

The build runs TypeScript project checks and creates the production site in `frontend/dist`. The Playwright suite covers the main demo journey and selected invalid-request and configuration cases.

## Supabase setup

The repository includes database migrations and Edge Function source under `supabase/`.

1. Create or select a Supabase project.
2. Apply the SQL migrations in `supabase/migrations/`.
3. Deploy `save-project`, `create-project-invitation`, and `accept-project-invitation`.
4. Configure Supabase Auth's Site URL and allowed redirects for the deployed site and any local development URLs.
5. Configure the GitHub Pages build with the Supabase project URL and publishable key.
6. Test sign-in, project creation, invitation acceptance, and edits using separate client and freelancer accounts.

For the hosted demo, the Pages URL is `https://hackathonsbytechtitans-hub.github.io/briefready-round2/`. Keep Supabase service-role secrets in server-side function settings only.

## Deploy to GitHub Pages

The `.github/workflows/deploy.yml` workflow builds and publishes the frontend when changes are pushed to `main`, and can also be started manually from the repository's Actions tab. Set the repository's Pages source to **GitHub Actions**.

## Product roadmap

1. **Reliability:** test sign-in, invitations, saving, revisions, approvals, and tracking across two accounts and multiple devices.
2. **Collaboration:** add project conversation threads, notifications, and secure file sharing.
3. **Freelancer productivity:** add reusable templates, saved clients, project search, exports, and an active-project dashboard.
4. **Agency support:** add team workspaces, member roles, assignments, and shared project oversight.
5. **Discovery:** pilot opt-in freelancer profiles, portfolios, search, and contact requests after validating demand and moderation needs.
6. **Payments and reviews:** investigate milestone payments and verified reviews only after operational, refund, privacy, and fraud controls are defined.

Potential commercialization could begin with a free core workflow, then test paid templates, higher project limits, branded exports, or small-team features with freelancers before investing in a full marketplace. These are future plans, not features currently included.

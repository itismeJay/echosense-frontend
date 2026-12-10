# EchoSense — Web Dashboard and Landing Page

EchoSense helps schools notice possible bullying and verbal aggression in the classroom. A small listening box
(Raspberry Pi 5 + USB microphone) detects concerning Bisaya, Tagalog and English speech, uses the tone of voice as
context that raises or lowers an alert's severity, analyzes the audio on the device, and sends a short alert — never a recording. Teachers, guidance counselors
and school administrators review alerts on this web dashboard and on the Android app.

Alerts are possible, unverified signals. A person always reviews them and decides what happened.

- **Landing page:** https://echosense-frontend.vercel.app
- **Web dashboard:** https://echosense-frontend.vercel.app/login

## Repositories

| Repository | Purpose |
| --- | --- |
| [echosense-edge](https://github.com/itismeJay/echosense-edge) | Software on the classroom box: listens, detects concerning speech (tone adjusts severity), sends alerts. |
| [echosense-backend](https://github.com/itismeJay/echosense-backend) | FastAPI backend: accounts, schools, devices, alerts, notifications, reports and audit logs. |
| [echosense-frontend](https://github.com/itismeJay/echosense-frontend) | This repo: the public landing page and the web dashboard (Next.js). |
| [echosense-mobile](https://github.com/itismeJay/echosense-mobile) | Android app (Expo / React Native) with push notifications for staff. |

## Features

**Public landing page (`/`)** — about, features, screenshots, demo video, system requirements, APK download and
install steps, user manual and troubleshooting, team. All values come from `src/config/landing.ts`.

**Accounts and sign-in (all roles)**
- Accounts are created by administrators only; each person gets a temporary password and must choose a new one at first sign-in.
- Email verification through an activation link; "Email not verified" status on People.
- Forgot password (emailed reset link) and administrator password reset (one-time temporary password).
- Light, Dark and System themes, saved per user.

**Monitoring (teachers, counselors, administrators)**
- Dashboard: today's summary, alerts that need action, room status (Action needed / Watch / Normal), alert counts by level, words heard most, rooms by risk.
- Real-time alerts and notifications over server-sent events: live bell, toasts (urgent vs. regular) and a notifications page.
- Alerts: Needs review and All alerts, with search and filters (severity, classroom, dates).
- Alert detail: what was said, language, severity with its reasons, suggested next steps; mark reviewed / handled / resolved with Undo.
- Teachers see only the classrooms assigned to them; counselors and administrators see the whole school.

**Reports (every role)**
- Daily, weekly, monthly or custom period, per classroom or whole school; preview, download as PDF or Excel, or print.

**School administration (school admin)**
- Classrooms and devices: add a box by scanning its QR label (or typing the code), live Online/Offline status, area map, recent alerts per room, Wi-Fi setup for the box.
- People: add accounts, assign rooms to teachers, reset passwords, resend the welcome email, remove accounts.
- Settings: notification levels, school hours, detection sensitivity, word list (turn off global words, add the school's own words).
- Activity: account actions audit trail and system logs, with filters and CSV download.

**Platform (super admin)**
- All schools with an Enter school mode to act as that school's administrator.
- Boxes: create new boxes, printable QR labels and identity files, reset a box.
- Global detection settings and the global word list.

## Tech stack

- Next.js 16 (App Router), React 19, TypeScript (strict)
- Tailwind CSS v4 (design tokens in `app/globals.css`)
- Recharts (charts), lucide-react (icons), framer-motion, react-hot-toast
- `@microsoft/fetch-event-source` (server-sent events), jsQR and qrcode (QR setup)
- Tests: Node's built-in test runner (`node --test`)
- Hosting: Vercel

## System requirements

- **Node.js 20.9 or later** (required by Next.js 16; developed on Node 24) and npm
- **Browsers:** latest Chrome, Edge, Firefox or Safari. QR scanning needs camera access on a secure origin (HTTPS or localhost).
- A running EchoSense backend (see echosense-backend)

## Install and configure

```bash
git clone https://github.com/itismeJay/echosense-frontend.git
cd echosense-frontend
npm install
cp .env.example .env.local   # then fill in the values
```

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_API_URL` | Browser-reachable origin of the EchoSense backend API. The backend must allow this frontend's origin in its CORS list. |

Landing page links (APK, demo video, user manual, contact, team details) are not environment variables; edit
`src/config/landing.ts`.

## Run locally

```bash
npm run dev    # http://localhost:3000
```

| Script | What it does |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm run build` | Production build |
| `npm run start` | Serve the production build |
| `npm test` | Run the test suite (`tests/*.test.mjs`) |
| `npm run lint` | ESLint |

## Deployment

The app is deployed on Vercel (project `echosense-frontend`). Set `NEXT_PUBLIC_API_URL` in the Vercel project's
environment variables for Production and Preview, then deploy from the Git repository; Vercel runs `npm run build`.
After changing a `NEXT_PUBLIC_` variable, redeploy so the new value is built in.

## Team

- **RB Jay Salamanes** — System Developer
- **Khirt A. Abapo** — Project Manager
- **Dharel Khin C. Melegrito** — System Analyst

BSIT 4B, Institute of Computing, Davao del Norte State College (DNSC).

[TODO: group #, official title, adviser]

## Academic note

EchoSense is an academic capstone project of the Institute of Computing, Davao del Norte State College (DNSC), 2026.
It is a research prototype: alerts support, and never replace, the judgment of school staff.

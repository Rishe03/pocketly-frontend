# Pocketly

A simulated digital banking app built around saving. Customers log in with a mobile number and a 4-digit MPIN. They keep everyday money in a **Main Balance** and split savings into **Goal Pockets**. They can set an optional **daily spending cap**, send money to other Pocketly accounts or partner banks, and cash in or out at a partner **cashier**, who confirms each request on the cashier's own screen.

> Frontend for **ITE 18 – Application Development and Emerging Technologies**, Caraga State University, College of Computing and Information Sciences.
> Pocketly is a simulation: no real money or real personal data is involved.

## Contents

- [Features](#features)
- [Screenshots](#screenshots)
- [Roles](#roles)
- [Tech stack](#tech-stack)
- [Getting started](#getting-started)
- [Scripts](#scripts)
- [Project structure](#project-structure)
- [Routes](#routes)
- [How it talks to the backend](#how-it-talks-to-the-backend)
- [Security](#security)
- [Design and accessibility](#design-and-accessibility)
- [Testing](#testing)
- [Known limitations](#known-limitations)
- [Team](#team)
- [Credits and licenses](#credits-and-licenses)

## Features

**Customers**
- Sign up in five steps: details, one-time code, create MPIN, confirm MPIN, optional daily cap. The account number appears on the success screen.
- **One-time codes (server-checked):** sign-up, Forgot MPIN and every cash-out or bank transfer ask for a 6-digit code. The screen asks the server for a code (`POST /auth/send-otp`), the server checks it (`POST /auth/verify-otp`) and returns a single-use `verification_token` that the next request carries. The app has no built-in code. Until the server has a send-otp route, the screen says no SMS is sent yet. 3 wrong codes → 30-second wait.
- **Forgot MPIN:** mobile number → code → new MPIN and confirm.
- Log in with an on-screen MPIN keypad. The physical keyboard works too.
- Home: Main Balance with hide/show, quick actions (Cash-in, Cash-out, Transfer, Bank Transfer), a 30-day overview and recent activity.
- **Goal Pockets:** create, edit, lock until a date, add funds, move money back to the Main Balance, or withdraw a pocket as cash.
- **Goal timeline:** each pocket shows your weekly saving pace, the date you will reach the goal at that pace, and whether you are on track. An **Adjust my timeline** planner shows how saving more each week changes the finish date, or how much a week a chosen date needs. When a goal is almost reached (80% saved or more), or behind its date, a reminder appears in the notification bell and on Notifications, linking to the pocket.
- **Cash-in / Cash-out** through a partner cashier. You get a slip with a reference code that expires after 24 hours. You can check its status or cancel it.
- **Transfer** to another Pocketly account number, with an optional note.
- **Bank Transfer** to a partner bank, showing its fee.
- **Daily spending cap** (₱100–₱50,000, or none). The app warns at 80% and blocks at 100%.
- **Notifications:** the bell on Home and Pockets shows how many are new and opens a list (reminders first, then the newest from the server). Tapping one marks it read and opens what it is about: the slip or transfer receipt (also when the code is only in the message), the pocket, Stats, the account status or Contact support. Anything else opens the notification in full. **Mark all read** clears the reminders too, so the red count goes away and stays away after a reload.
- **Frozen or closed account:** the app shows only a status screen (with a countdown when the freeze has an end date), Contact support and Log out. It checks again every 15 seconds and returns to Home when the account is active.
- **Contact support** saves a support request (with a ticket) that admins answer; **Close my account** in Settings sends a close request the same way. Your requests and the answers show on the support page.
- **Offline partner banks** are marked Offline in Linked Accounts and Bank Transfer and cannot be chosen.
- Insights chart (week / month), transaction history, profile, change MPIN, "Ask for MPIN" on/off, linked banks, Terms and Security Policy.

**Cashiers and admins**
- **Counter:**
  - Look up a slip by its code and see the customer, account number, amount and expiry.
  - Approve or reject the slip with an optional note, after a confirmation step.
  - Slips that were already processed, cancelled or expired cannot be processed again.
- **Pending slips:** every slip waiting for a cashier, with filters.
- **Admin home:** the admin tools and the cashier tools on one page, with the number of support requests waiting.
- **Support requests (admin):** pending and resolved requests with the customer, mobile, account number, topic, reference and message. Close-account requests are marked; "Open account" goes straight to its status change. Mark resolved with a note the customer sees. The list refreshes every 30 seconds.
- **Customer accounts (admin):** freeze, reactivate or close an account, after a confirmation. Accounts are listed from recent cash slips, or opened by their account ID (the audit log links to them).
- **Partner banks (admin):** add a bank (name, routing code, fee), change its name or fee, and turn it on or off for customers.
- **Audit log (admin):** security and admin events, newest first, 20 per page, filtered by action, what it was about, and dates.

**Everywhere**
- Logs you out after 1 minute without activity.
- Pages animate as they change: slide forward or back, and cross-fade between tabs. "Reduce motion" is respected.
- Mobile-first layout, with a desktop layout from 1024 px (side navigation rail).

## Screenshots

| Log in | Home | Goal Pockets | Goal timeline |
|---|---|---|---|
| ![Log in](docs/screenshots/login.png) | ![Home](docs/screenshots/home.png) | ![Goal Pockets](docs/screenshots/pockets.png) | ![Goal timeline](docs/screenshots/goal-timeline.png) |

| Insights and daily cap | Cash-in slip | Cashier: pending slips | Cashier: counter |
|---|---|---|---|
| ![Insights](docs/screenshots/insights.png) | ![Cash-in slip](docs/screenshots/cash-in-slip.png) | ![Pending slips](docs/screenshots/cashier-queue.png) | ![Counter](docs/screenshots/cashier-counter.png) |

| Admin home | Customer accounts | Partner banks | Audit log |
|---|---|---|---|
| ![Admin home](docs/screenshots/admin-home.png) | ![Customer accounts](docs/screenshots/admin-accounts.png) | ![Partner banks](docs/screenshots/admin-banks.png) | ![Audit log](docs/screenshots/admin-audit.png) |

| Notification bell | One-time code (demo) | Frozen account | Support requests (admin) |
|---|---|---|---|
| ![Notification bell](docs/screenshots/notification-bell.png) | ![One-time code](docs/screenshots/otp-verify.png) | ![Frozen account](docs/screenshots/account-frozen.png) | ![Support requests](docs/screenshots/admin-support.png) |

Desktop:

![Desktop Home](docs/screenshots/desktop-home.png)

## Roles

The backend returns the user's role at login. The app sends each role to its own home, and keeps it out of the other roles' pages (`app/middleware/auth.global.ts`, `app/utils/roles.ts`).

| Role | Lands on | Can open |
|---|---|---|
| Customer | `/` | customer pages only |
| Cashier | `/cashier` | Counter and Pending slips |
| Admin | `/admin` | admin tools (accounts, partner banks, audit log) and the cashier tools |

The server checks the role again on every staff request, so the routing only decides what each person sees.

## Tech stack

| Area | Choice |
|---|---|
| Framework | [Nuxt 4](https://nuxt.com) (Vue 3, TypeScript), client-rendered (`ssr: false`) |
| State | [Pinia](https://pinia.vuejs.org) setup stores |
| UI | [Nuxt UI 4](https://ui.nuxt.com) + [Tailwind CSS 4](https://tailwindcss.com) |
| Icons | [Lucide](https://lucide.dev) through `@iconify-json/lucide`, bundled with the app (no icon requests at runtime) |
| Fonts | Poppins (text) and Inter (amounts), through Nuxt UI's font module |
| Backend | Pocketly API (NestJS, hosted on Railway), built by the backend team |
| Quality | Vitest, vue-tsc, ESLint (`@nuxt/eslint` + `eslint-plugin-better-tailwindcss`) |

## Getting started

Requirements: Node.js 20 or newer, and npm (or pnpm).

```bash
git clone https://github.com/Rishe03/pocketly-frontend.git
cd pocketly-frontend
npm install
```

The app connects to the production backend by default. To use another backend, copy `.env.example` to `.env` and set:

```bash
NUXT_PUBLIC_API_BASE=https://pocketly-backend-production.up.railway.app/api
```

Run it:

```bash
npm run dev
```

Open http://localhost:3000. The backend allows this address for its login cookie. A different port would also need to be allowed by the backend (CORS).

To log in you need an account on the backend:
- **Customers** can sign up in the app (**Create Account**).
- **Cashier and admin** accounts are created by the backend team.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Development server on http://localhost:3000 |
| `npm run build` | Production build (`.output/`) |
| `npm run preview` | Serve the production build |
| `npm test` | Unit tests (Vitest) |
| `npm run typecheck` | Type check (vue-tsc) |
| `npm run lint` | ESLint |

## Project structure

```
app/
├── app.vue                  # <UApp><NuxtLayout><NuxtPage/></NuxtLayout></UApp>
├── error.vue                # friendly page when Pocketly cannot be reached
├── assets/css/main.css      # design tokens (colors, fonts) and page transitions: the only CSS file
├── components/
│   ├── features/            # BalanceCard, PocketCard, GoalTimeline, NotificationBell, OtpVerify, PinKeypad, MpinPrompt, ...
│   ├── layout/              # BottomNav (mobile), SideRail (desktop)
│   └── ui/                  # AmountInput, BottomSheet, SummaryCard, ToggleSwitch, ProgressBar, ...
├── composables/             # useValidation, useMpinCheck, useCapCheck, useGoalDates, useIdleLogout, useStatusWatch, useReminders, ...
├── layouts/                 # default (tabs), focus (full-screen flows), auth (log in / sign up), staff (cashier/admin)
├── middleware/auth.global.ts  # logged in? which role may open this page? loads the customer's data; frozen/closed -> /account-status
├── pages/                   # file-based routes (see below)
├── plugins/page-motion.ts   # picks the direction of each page transition
├── services/
│   ├── api.ts               # PocketlyApi: the one contract between the app and the backend
│   ├── httpApi.ts           # its implementation: requests, session tokens, MPIN lockout
│   ├── mappers.ts           # backend JSON -> the app's own types
│   └── index.ts             # useApi()
├── stores/                  # auth, account, registration, cashier, admin, support (Pinia)
├── types/models.ts          # Pocket, Transaction, CashierSlip, SessionUser, ...
└── utils/                   # money/date formatting, limits, goalPlan, roles, pageMotion, ...
public/                      # favicon (Pocketly logo)
tests/                       # Vitest unit tests (+ a fake fetch server)
docs/screenshots/            # images used in this README
```

## Routes

| Route | Page | Access |
|---|---|---|
| `/welcome` | Splash, then Log in | public |
| `/login` | Mobile number + MPIN | public |
| `/register`, `/register/verify`, `/register/mpin`, `/register/confirm-mpin`, `/register/spending-cap`, `/register/success` | Sign-up steps | public |
| `/forgot-mpin`, `/forgot-mpin/verify`, `/forgot-mpin/new` | Forgot MPIN: number, code, new MPIN | public |
| `/terms`, `/security` | Terms & Conditions, Security Policy | public |
| `/` | Home | customer |
| `/pockets`, `/pockets/new`, `/pockets/:id` | Goal Pockets, create, detail with goal timeline | customer |
| `/cash-in`, `/cash-in/:ref` | Cash-in request and slip | customer |
| `/cash-out`, `/cash-out/amount`, `/cash-out/verify`, `/cash-out/confirm`, `/cash-out/:ref` | Cash-out request (with a one-time code) and slip | customer |
| `/transfer`, `/transfer/amount`, `/transfer/confirm`, `/transfer/:ref` | Transfer and receipt | customer |
| `/bank-transfer` | Bank Transfer | customer |
| `/stats` | Insights and daily cap | customer |
| `/history`, `/notifications` | Transactions, notifications | customer |
| `/settings`, `/settings/personal`, `/settings/linked-accounts`, `/settings/change-mpin` | Profile and settings | customer |
| `/support` | Contact support and your requests | customer (also when frozen or closed) |
| `/account-status` | Frozen / closed account screen | customer (only when frozen or closed) |
| `/cashier`, `/cashier/queue` | Counter, Pending slips | cashier, admin |
| `/admin` | Admin home | admin |
| `/admin/support`, `/admin/accounts`, `/admin/banks`, `/admin/audit` | Support requests, Customer accounts, Partner banks, Audit log | admin |

Logged-out visitors who open a private page go to `/welcome` (for `/`) or `/login`.

## How it talks to the backend

Every store talks to the server only through `PocketlyApi` (`app/services/api.ts`). `httpApi.ts` implements it against the backend's OpenAPI spec (`<API>/docs`), and `mappers.ts` turns the JSON into the app's types.

| Feature | Backend |
|---|---|
| Log in / sign up / session | `POST /auth/login`, `POST /auth/register`, `POST /auth/refresh`, `GET /users/me` |
| Account data | `GET /accounts/me`, `/pockets`, `/transactions/history`, `/cash-requests`, `/notifications`, `/partner-banks` |
| Pockets | `POST /pockets`, `PATCH /pockets/:id`, `POST /pockets/:id/deposit`, `/withdraw` |
| Cash-in / Cash-out slips | `POST /cash-requests`, `DELETE /cash-requests/:id` |
| Transfer / Bank Transfer | `POST /transactions/transfer`, `POST /external-transfers` |
| Settings | `PATCH /users/me`, `/accounts/me/daily-cap`, `/accounts/me/security-settings` |
| Cashier | `GET /cash-requests?reference_code=` / `?status=pending`, `POST /cashier/cash-requests/process` |
| One-time codes, Forgot MPIN | `POST /auth/send-otp` (not on the live server yet), `POST /auth/verify-otp`, `POST /auth/reset-mpin`; logout calls `POST /auth/logout` |
| Support requests (proposed) | `POST/GET /support-requests`, `GET /admin/support-requests`, `PATCH /admin/support-requests/:id` |
| Admin | `PATCH /admin/accounts/:id/status`, `GET /partner-banks?include_inactive=true`, `POST /admin/partner-banks`, `PATCH /admin/partner-banks/:id`, `GET /admin/audit-logs` |

[BACKEND-INTEGRATION.md](BACKEND-INTEGRATION.md) has the full route map, the decisions made, and the open questions for the backend team.

## Security

- **MPIN:**
  - It is sent to the server only inside the request that needs it. It is never stored (not in Pinia, cookies or browser storage) and never logged.
  - Login errors use one generic message: "Incorrect mobile number or MPIN."
  - Three wrong tries in a row lock MPIN entry for 30 seconds. The count survives a page reload in the same tab. The server has its own lockout too.
- **Session:**
  - The short-lived access token (15 minutes) is kept in memory only.
  - After a reload, the app asks for a new one through the backend's HTTP-only refresh cookie, which page scripts cannot read.
  - The app logs out after 60 seconds without activity.
- **What the browser keeps:**
  - Cookies: the last mobile number used, and goal dates per pocket.
  - `sessionStorage`: a "this tab has a session" flag and the wrong-try counters.
  - Nothing secret, and nothing in `localStorage`.

## Design and accessibility

- The design comes from the team's Figma file: navy/white palette, Poppins, a 393 × 852 mobile frame and a desktop layout from 1024 px.
- Every form field has a label. Errors are shown in text (`role="alert"`, `aria-invalid`), never by color alone.
- Visible focus rings, native buttons and links, and keyboard support on the MPIN keypad.
- Page transitions turn into a short fade when the device's "Reduce motion" setting is on.

## Testing

```bash
npm test            # 121 unit tests
npm run typecheck
npm run lint
```

| File | Covers |
|---|---|
| `tests/httpApi.test.ts` | login and lockouts, token refresh, wrong MPIN vs expired session, request bodies, slips, sign-up, cashier calls (against a fake `fetch`) |
| `tests/mappers.test.ts` | backend JSON → app types |
| `tests/goalPlan.test.ts` | weekly pace, projected date, weekly amount needed, overspending |
| `tests/roles.test.ts` | which role may open which page; reading the role in any shape; slip codes |
| `tests/admin.test.ts` | account status, partner banks, audit log paging and filters, input rules (against a fake `fetch`) |
| `tests/accountCare.test.ts` | frozen/closed status, one-time codes and lockout, Forgot MPIN reset, support requests, offline banks, where notifications open |
| `tests/pageMotion.test.ts` | transition direction |
| `tests/logic.test.ts` | amount formatting, MPIN strength, 30-day overview, savings chart |

The full flows were also tested in a browser against a local stand-in of the backend:
- **Customer:** lockout, reload, transfer, cash-in/out, bank transfer, pockets, change MPIN, notifications and sign-up.
- **Cashier:** approve and reject, and the role redirects for all three roles.
- **Account care:** the bell and its links, offline banks, the cash-out code step, a support message and a close request, the admin resolving one and freezing the account, the customer's status screen, reactivation, the sign-up code step and Forgot MPIN.
- **Admin:** freeze and close accounts (a frozen customer cannot cash in), add, edit and turn off partner banks, page and filter the audit log, and a cashier being kept out of the admin pages.

## Known limitations

- **Goal dates** are saved in a cookie on the device until the backend adds a `target_date` field to pockets.
- **Log out** calls `POST /auth/logout` to clear the refresh cookie, and ends the session in the app even if that call fails.
- **One-time codes:** the server checks every code. The live backend has no `POST /auth/send-otp` yet, so no SMS is sent and the code screen says so (the team's seeded code still works with `/auth/verify-otp`). Its register, cash-out and bank-transfer DTOs also do not list `verification_token` yet: the app sends it, and if a strict server refuses that field the app retries once without it. The backend must add both before codes are enforced.
- **Forgot MPIN, support requests:** both have routes on the live backend; if one is ever missing, the screen says so honestly (Forgot MPIN points to a cashier, support shows the hotline).
- **Finding accounts:** the backend has no route that lists or searches accounts, so the admin sees the accounts on recent cash slips and can open any other one by its account ID.
- **Deploying** the frontend on another domain needs the backend's refresh cookie set to `SameSite=None; Secure`, and CORS for that domain.

## Team

- Lhyzl Jhyn T. Dooma
- Krischelle Ann M. Mernilo

ITE 18 – CSDELM2, instructor: Glaicel Araneta.

- Design (Figma): https://www.figma.com/design/vQLVzKzR2cMHd8KeEBCYN5/ITE-18
- Backend API docs: https://pocketly-backend-production.up.railway.app/api/docs

## Credits and licenses

| Resource | License |
|---|---|
| [Nuxt](https://nuxt.com), [Vue](https://vuejs.org), [Pinia](https://pinia.vuejs.org), [Nuxt UI](https://ui.nuxt.com) | MIT |
| [Tailwind CSS](https://tailwindcss.com) | MIT |
| [Poppins](https://fonts.google.com/specimen/Poppins) and [Inter](https://fonts.google.com/specimen/Inter) fonts | SIL Open Font License 1.1 |
| [Lucide](https://lucide.dev) icons | ISC |
| Pocketly logo and interface designs | Original work of the team |

This project is released under the [MIT License](LICENSE).

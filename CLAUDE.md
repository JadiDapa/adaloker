# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## Commands

```bash
npm run dev        # start dev server
npm run build      # production build
npm run lint       # run ESLint

npm run db:migrate   # prisma migrate dev — create and apply migration
npm run db:generate  # regenerate client after schema changes
npm run db:studio    # open DB browser

npm run import:sheet -- <csv> [--apply]  # spreadsheet import, dry-run by default
npm run bot:whatsapp
npm run mcp:jobs
```

## Architecture

Adaloker — a **single-user** job-application tracker (one owner). The schema follows the
owner's "job tracker" spreadsheet; the DB is also meant to be fed by a scraper.

Stack: Next.js 16 App Router, React 19, TypeScript, Tailwind v4, Prisma 7 + PostgreSQL,
Clerk (`@clerk/nextjs`) as a login gate only, TanStack Query, shadcn/ui (radix base,
`maia` style), Google Gen AI SDK (`@google/genai`, Gemini) for the "AI dump" feature.

### Routes

- `app/(auth)/sign-in|sign-up/[[...x]]/` — Clerk's own `<SignIn>`/`<SignUp>` components
- `app/page.tsx` — the job board
- `app/profile/page.tsx` — Personal Data Hold (CV-style profile)
- `app/letters/page.tsx` — application letter PDFs
- `app/no-access/page.tsx` — signed in but not the owner, or `OWNER_CLERK_ID` unset
- `app/action/` — Next.js Server Actions (all files `"use server"`)

`proxy.ts` (Next 16's replacement for `middleware.ts`) runs `clerkMiddleware()`: pages
other than `/sign-in`/`/sign-up` require a session. It also runs on `/api/uploadthing`
(without redirecting) so `auth()` works there.

### Server-side layers

```
app/action/          ← Server Actions: requireOwner → validate → call Service → revalidatePath
servers/validators/  ← Zod schemas + DTO types
servers/services/    ← DB access via Prisma
lib/prisma.ts        ← singleton PrismaClient (PrismaPg adapter)
lib/ai/               ← Gemini structured-output calls that turn free text into structured DTOs
```

Actions, the WhatsApp bot, the MCP server and the import script all go through the services.
Actions import validators, services, and `lib/ai/*`. Services import from `lib/prisma`.
Nothing else should touch Prisma directly.

### Prisma

The client is generated to `generated/prisma/` (not the default location). Always import
from `@/generated/prisma`, not from `@prisma/client`:

```ts
import { ApplicationStatus, FitLevel } from "@/generated/prisma";
import prisma from "@/lib/prisma";
```

Run `npm run db:generate` after any schema change. Prisma CLI is pinned to v7 to match
`@prisma/client`/`@prisma/adapter-pg` — don't let it drift to v8 without bumping all three
together.

### Domain models

- **JobApplication** — one posting plus your progress on it. `number` is a permanent
  running number (max+1) used by the bot and MCP instead of the cuid `id`. `externalId`
  ("ID Unik") is the upsert/dedupe key for import and scraper. `status` includes `EXPIRED`;
  UI labels are in `lib/job-labels.ts` (WISHLIST = "Baru", APPLIED = "Dilamar").
  `statusUpdatedAt` and the automatic `appliedAt` stamp are handled in
  `JobApplicationService.update` — don't write `status` around it. `fit` is
  `BEST|PARTIAL|WEAK`; `category` and `sourcePlatform` are free text. `source` +
  `rawDumpText` record how the row was created; `notes` is Tiptap HTML.
- **PersonalProfile** — singleton (`id = "singleton"`), created with default fields on first
  access. Every section is a free-form JSON list (see
  `servers/validators/personal-profile.validator.ts`; defaults in `lib/profile-defaults.ts`).
  `ProfileDocument` holds labeled uploads; `ApplicationLetter` is kept 7 days.

Calendar dates (found/posted/deadline/applied) are stored as UTC midnight of the
Asia/Jakarta date — use `lib/dates.ts` to parse, format and compare them.

### Spreadsheet import

`scripts/import-spreadsheet.ts` (parser in `scripts/lib/spreadsheet.ts`, test with
`npx tsx --test scripts/lib/spreadsheet.test.ts`). The dry run never loads Prisma.
`upsertByExternalId` keeps an existing row's status/dates/notes unless
`--overwrite-progress`.

### AI dump feature

`lib/gemini.ts` holds a singleton `GoogleGenAI` client and `AI_DUMP_MODEL`
(`gemini-3.5-flash-lite` — cheap and fast enough for structured extraction; this is a
shared API key paying for every user's dumps, so cost per call matters). `lib/ai/parse-job-dump.ts`
and `lib/ai/parse-profile-dump.ts` pass a typed `responseSchema` (`responseMimeType:
"application/json"`) so the response is always the expected JSON shape, then validate it
again with the matching Zod schema before it's ever shown to the user — the UI always
shows the extraction as an editable, reviewable form before saving, never saves straight
from the model.

### WhatsApp bot

`whatsapp-bot/index.ts` is a standalone Baileys script (`npm run bot:whatsapp`) that reuses
the services and `lib/ai/parse-job-dump.ts` directly (not the server actions, which need a
Next.js request). It only accepts messages whose chat JID, sender JID or sender phone is in
`WHATSAPP_ALLOWED_JIDS` (empty = ignore everything; rejected commands are logged with their
JID). A group JID allows every member of that group.

Commands: `/help`, `/id`, `/loker <text|link>` (and `/<link>`), `/list [n|all] [status]`,
`/set <#> <status>`, `/me`, `/ai` (Gemini key/quota check).

LID addressing: the real phone JID is in `key.participantPn` / `key.senderPn` (see
`resolveSenderPhoneJid`). Session credentials live in `whatsapp-bot/auth/` (gitignored).

### MCP server

`mcp-server/` — stdio server over the same services; see README for tools and registration.

### Auth

Clerk handles sign-up/sign-in. Sign-up is self-serve, so `lib/clerk-session.ts` allows only
`OWNER_CLERK_ID`: `requireOwner()` for pages and actions, `getOwnerState()` for route
handlers. Unset env = deny all. **Call `requireOwner()` in every new action or page that
touches data.**

### Components

- `components/ui/` — shadcn/ui primitives (radix-ui based); don't hand-edit, use the
  `shadcn` CLI
- `components/shared/` — `AppShell` (nav shell used by every authenticated page),
  `ToggleTheme`
- `components/applications/` — `ApplicationsBoard`, `ApplicationsTable` (stacked columns that fit
  the page without sideways scroll, show/hide kept in localStorage), `ApplicationList` (mobile), `ApplicationForm`
  (create + edit), `AddApplicationDialog` (manual + AI dump + URL), `StatusBadge`
- `components/profile/` — `ProfileForm` (AI dump card + manual form with
  `useFieldArray` for experience/education)

### Responsive / mobile app shell

Below `lg` (1024px) the app behaves like a native mobile app; at `lg+` it's the original
desktop layout. Mobile vs desktop markup is split with CSS (`lg:hidden` / `hidden lg:block`),
not JS, to avoid hydration flashes — `useIsMobile()` (`hooks/use-media-query.ts`) is only
for picking a primitive that mounts on interaction (Drawer vs Dialog/Sheet).

- `AppShell` takes page chrome as props (`title`, `subtitle`, `actions` for desktop,
  `mobileActions`/`mobileTitle`/`backHref`/`fab` for mobile) — pages don't hand-write `<h1>`s.
  Below `lg` it renders `MobileTopBar` (collapsing large title) and `BottomNav`
  (Board, Letters, Profile).
- `ResponsiveDialog` = bottom-sheet Drawer (vaul) on mobile, Dialog or right Sheet on desktop.
  Use it for new dialogs.
- Board: `ApplicationsBoard` owns optimistic state + actions (`board-context.tsx`,
  `useOptimistic`; deletes wait out a 5s Undo toast before calling the server) and filters
  (`use-application-filters.ts`), shared by the desktop `ApplicationsTable` and the mobile
  `ApplicationList` (swipe actions, status sheet, filter sheet). One `ApplicationDetailSheet`
  instance serves every row.
- Inputs must be ≥16px below `lg` (iOS zooms on focus otherwise); tap targets ≥44px.
- `pb-nav`, `pt-safe`/`pb-safe`, `neu-press`, `no-scrollbar` utilities live in `globals.css`.

### Styling

Tailwind v4 (PostCSS plugin), theme tokens in `app/globals.css` (tweakcn "Bubblegum"
theme — oklch color tokens, `.dark` class variant, custom shadow tokens). Use `cn()` from
`lib/utils.ts` for conditional classes. Fonts: Poppins (sans), Lora (serif), Fira Code
(mono), loaded via `next/font/google` in `app/layout.tsx`.

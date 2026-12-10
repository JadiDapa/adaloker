This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Setup

Single-user job tracker. Clerk is only the login gate: set `OWNER_CLERK_ID` (see
`.env.example`) to your Clerk user ID, otherwise every request is denied.

> The `*_single_user_tracker` migration **wipes all existing data** (applications, profile,
> documents, letters) before reshaping the tables.

## Import the spreadsheet

```bash
npm run import:sheet -- <file.csv>           # dry run: validate + summary, no database
npm run import:sheet -- <file.csv> --apply   # upsert by "ID Unik" in one transaction
```

Re-running does not duplicate. Existing rows get fresh posting data but keep their status,
dates and notes unless you pass `--overwrite-progress`.

## WhatsApp bot

`npm run bot:whatsapp`. It only obeys chats/numbers listed in `WHATSAPP_ALLOWED_JIDS`.
Send `/help` for the commands.

## MCP server

A stdio MCP server (`mcp-server/`) that lets Claude Code / Claude Desktop (or a scraper)
read and edit the tracker. Tools: `list_jobs`, `get_job`, `count_by_status`, `add_job`,
`upsert_job` (dedupe by `externalId`), `update_job`, `update_status`. Jobs are addressed by
their `#number`. There is no delete, raw SQL, or attachment access, and the write tools
accept `dry_run`.

It only needs `DATABASE_URL` from the repo's `.env`. Run it by hand with `npm run mcp:jobs`.

### Register it

Clients must start it with `node`, not `npm run` (npm prints to stdout, which breaks the
protocol). Use absolute paths, including `--tsconfig` so the `@/` imports resolve from any
directory. Replace `<repo>` with this repo's path.

```bash
claude mcp add jobs --scope user -- node <repo>/node_modules/tsx/dist/cli.mjs --tsconfig <repo>/tsconfig.json <repo>/mcp-server/index.ts
```

Claude Desktop (`claude_desktop_config.json`):

```json
{
  "mcpServers": {
    "jobs": {
      "command": "node",
      "args": [
        "<repo>/node_modules/tsx/dist/cli.mjs",
        "--tsconfig",
        "<repo>/tsconfig.json",
        "<repo>/mcp-server/index.ts"
      ]
    }
  }
}
```

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

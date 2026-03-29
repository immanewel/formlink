# Formlink

AI-powered conversational intake forms that write directly to Notion.

No static fields. Respondents chat with Claude. When enough info is collected, Claude calls Notion MCP and creates a structured row — no manual API wrapper, no field mapping.

**Live:** https://formlink.appwrite.network

---

## How it works

**Creator flow:** Connect Notion → pick a database → chat with Claude to configure the form (field contexts, slug) → publish → share link.

**Respondent flow:** Visit `/f/slug` → have a conversation → data lands in Notion.

---

## Stack

- [TanStack Start](https://tanstack.com/start) — SSR, file-based routing, server functions
- [Anthropic Claude](https://anthropic.com) (`claude-sonnet-4-20250514`) — drives both setup and intake conversations
- [Notion MCP](https://github.com/notionhq/notion-mcp-server) — self-hosted on Railway, called at runtime via Anthropic's MCP connector
- [Appwrite](https://appwrite.io) — Notion OAuth session + submissions storage

All API keys server-side only. No credentials in the browser.

---

## Setup

```bash
cd formlink
npm install
cp .env.example .env   # fill in your keys
npm run dev
```

### Required env vars

```
ANTHROPIC_API_KEY
NOTION_MCP_URL           # deployed HTTP Notion MCP server
NOTION_MCP_AUTH_TOKEN    # auth token for your MCP server
NOTION_CLIENT_ID         # Notion OAuth app
NOTION_CLIENT_SECRET
NOTION_REDIRECT_URI      # e.g. http://localhost:3000/notion/callback
APPWRITE_ENDPOINT
APPWRITE_PROJECT_ID
APPWRITE_DATABASE_ID
APPWRITE_API_KEY
APP_URL
```

### Deploy Notion MCP server

```dockerfile
FROM node:22-alpine
RUN npm install -g @notionhq/notion-mcp-server
EXPOSE 3000
CMD ["sh", "-c", "notion-mcp-server --transport http --port 3000 --auth-token ${NOTION_MCP_AUTH_TOKEN}"]
```

Deploy to Railway, Fly, or any Docker host. Set `NOTION_MCP_URL` to the public URL.

---

## Project structure

```
src/
├── lib/
│   ├── anthropic.ts   # callClaude() with MCP connector
│   ├── prompts.ts     # buildSystemPrompt(), buildCreatorPrompt()
│   ├── appwrite.ts    # client factories
│   ├── forms.ts       # form CRUD
│   ├── notion.ts      # schema + database helpers
│   └── auth.ts        # session management
├── components/
│   └── ChatWindow.tsx # main chat UI (creator + respondent)
├── routes/
│   ├── f.$slug.tsx              # public intake
│   ├── dashboard.*.tsx          # creator dashboard
│   └── notion.callback.tsx      # OAuth handler
└── types/index.ts               # all shared types
```

---

## Built for

[Notion MCP Challenge](https://dev.to/challenges/notion-2026-03-04) on DEV.to

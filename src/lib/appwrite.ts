import { Account, Client, Databases, ID, OAuthProvider, Query, Users } from 'node-appwrite'

// Re-export node-appwrite helpers so callers don't need to import them directly
export { ID, OAuthProvider, Query }

// ─── Client factories ────────────────────────────────────────────────────────

/** Admin client — uses server API key, full privileges. Use for DB reads/writes. */
export function createAdminClient() {
  const client = new Client()
    .setEndpoint(process.env.APPWRITE_ENDPOINT!)
    .setProject(process.env.APPWRITE_PROJECT_ID!)
    .setKey(process.env.APPWRITE_API_KEY!)

  return {
    account: new Account(client),
    databases: new Databases(client),
    users: new Users(client),
  }
}

/** Anonymous client — no auth, for public API calls like OAuth session exchange. */
export function createAnonClient() {
  const client = new Client()
    .setEndpoint(process.env.APPWRITE_ENDPOINT!)
    .setProject(process.env.APPWRITE_PROJECT_ID!)
  return { account: new Account(client) }
}

/** Session client — uses user session token, scoped to that user. Use for auth-aware ops. */
export function createSessionClient(sessionSecret: string) {
  const client = new Client()
    .setEndpoint(process.env.APPWRITE_ENDPOINT!)
    .setProject(process.env.APPWRITE_PROJECT_ID!)
    .setSession(sessionSecret)

  return {
    account: new Account(client),
    databases: new Databases(client),
  }
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

/**
 * Reads the Notion access token from Appwrite user prefs.
 * Written by account.updatePrefs in /notion/callback after OAuth.
 * Returns null if the user has not connected Notion yet.
 */
export async function getNotionToken(userId: string): Promise<string | null> {
  const { users } = createAdminClient()
  const prefs = await users.getPrefs(userId)
  return (prefs.notion_access_token as string) || null
}

// ─── Constants ───────────────────────────────────────────────────────────────

export const DB_ID = process.env.APPWRITE_DATABASE_ID ?? ''
export const FORMS_COLLECTION = 'forms'
export const SUBMISSIONS_COLLECTION = 'submissions'

// ─── Domain types ───────────────────────────────────────────────────────────

export type FieldContext = {
  notion_property: string
  intent: string
}

export type Form = {
  $id: string
  user_id: string
  slug: string
  name: string
  description: string
  notion_database_id: string
  field_contexts: FieldContext[]
  /** Snapshot of Notion DB schema at form creation time. Null for Phase 0 forms. */
  schema: NotionProperty[] | null
  collect_location: boolean
  allow_file_upload: boolean
  expires_at: string | null
  active: boolean
  $createdAt: string
}

export type Submission = {
  $id: string
  form_id: string
  notion_page_id: string
  /** JSON-stringified collected fields (stored as string in Appwrite) */
  collected_data: string
  feature_collection: string | null
  completed: boolean
  $createdAt: string
}

export type AppwriteUser = {
  $id: string
  email: string
  name: string
}

// ─── Chat types ──────────────────────────────────────────────────────────────

export type ChatMessage = {
  role: 'user' | 'assistant'
  content: string
}

export type TurnResponse =
  | { type: 'message'; text: string }
  | { type: 'complete'; notion_page_id: string; text: string }

// ─── Router context ──────────────────────────────────────────────────────────

import type { QueryClient } from '@tanstack/react-query'

export type RouterContext = {
  queryClient: QueryClient
}

// ─── Notion schema (hardcoded for Phase 0 demo DB) ──────────────────────────

export type NotionProperty = {
  name: string
  type: string
}

export const DEMO_SCHEMA: NotionProperty[] = [
  { name: 'Full Name', type: 'title' },
  { name: 'Email', type: 'email' },
  { name: 'Organization', type: 'rich_text' },
  { name: 'Project Type', type: 'select' },
  { name: 'Current Challenge', type: 'rich_text' },
  { name: 'Budget Range', type: 'select' },
  { name: 'Timeline', type: 'select' },
  { name: 'How They Found Us', type: 'select' },
]

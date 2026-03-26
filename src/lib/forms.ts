import type { Form, NotionProperty, Submission } from '#/types'
import {
  DB_ID,
  FORMS_COLLECTION,
  SUBMISSIONS_COLLECTION,
  Query,
  createAdminClient,
} from './appwrite'

/** Returns false if the form is inactive or past its expiry date. */
export function isFormActive(form: Form): boolean {
  if (!form.active) return false
  if (!form.expires_at) return true
  return new Date(form.expires_at) > new Date()
}

function parseForm(doc: Record<string, unknown>): Form {
  const raw = doc as unknown as Form & { schema?: string | NotionProperty[] | null }
  return {
    ...raw,
    field_contexts:
      typeof raw.field_contexts === 'string'
        ? JSON.parse(raw.field_contexts)
        : (raw.field_contexts ?? []),
    schema:
      typeof raw.schema === 'string'
        ? JSON.parse(raw.schema)
        : (raw.schema ?? null),
  }
}

/** Fetches a single form by its URL slug. Throws if not found. */
export async function getFormBySlug(slug: string): Promise<Form> {
  const { databases } = createAdminClient()
  const result = await databases.listDocuments(DB_ID, FORMS_COLLECTION, [
    Query.equal('slug', slug),
    Query.limit(1),
  ])
  if (result.documents.length === 0) throw new Error('FORM_NOT_FOUND')
  return parseForm(result.documents[0] as Record<string, unknown>)
}

/** Fetches all forms belonging to a user, newest first. */
export async function getFormsByUser(userId: string): Promise<Form[]> {
  const { databases } = createAdminClient()
  const result = await databases.listDocuments(DB_ID, FORMS_COLLECTION, [
    Query.equal('user_id', userId),
    Query.orderDesc('$createdAt'),
  ])
  return result.documents.map((d) => parseForm(d as Record<string, unknown>))
}

/** Fetches submissions for a form, newest first. */
export async function getSubmissionsByForm(formId: string): Promise<Submission[]> {
  const { databases } = createAdminClient()
  const result = await databases.listDocuments(DB_ID, SUBMISSIONS_COLLECTION, [
    Query.equal('form_id', formId),
    Query.orderDesc('$createdAt'),
  ])
  return result.documents as unknown as Submission[]
}

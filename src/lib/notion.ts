import type { NotionProperty } from '#/types'

const NOTION_VERSION = '2022-06-28'

export type NotionDatabase = {
  id: string
  name: string
  icon: string | null
  property_count: number
  url: string
}

/**
 * Fetches databases the user has shared with the Notion integration.
 * Uses the Notion search API filtered to databases only.
 */
export async function getNotionDatabases(token: string): Promise<NotionDatabase[]> {
  const res = await fetch('https://api.notion.com/v1/search', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Notion-Version': NOTION_VERSION,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      filter: { value: 'database', property: 'object' },
      page_size: 20,
    }),
  })

  if (!res.ok) throw new Error('NOTION_API_ERROR')

  const data = await res.json()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return data.results
    .filter((r: any) => r.object === 'database')
    .map((db: any) => ({
      id: db.id,
      name: db.title?.[0]?.plain_text || 'Untitled',
      icon: db.icon?.emoji ?? null,
      property_count: Object.keys(db.properties || {}).length,
      url: db.url,
    }))
}

/**
 * Fetches the property schema for a single Notion database.
 * Returns property names and types only — no values.
 */
export async function getNotionSchema(dbId: string, token: string): Promise<NotionProperty[]> {
  const res = await fetch(`https://api.notion.com/v1/databases/${dbId}`, {
    headers: {
      Authorization: `Bearer ${token}`,
      'Notion-Version': NOTION_VERSION,
    },
  })

  if (!res.ok) throw new Error('NOTION_SCHEMA_ERROR')

  const data = await res.json()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return Object.entries(data.properties || {}).map(([name, prop]: [string, any]) => ({
    name,
    type: prop.type as string,
  }))
}

import type { FieldContext, Form, NotionProperty } from '#/types'

/**
 * Builds the system prompt for the creator setup conversation.
 * Guides Claude to gather field contexts and emit a FORM_READY signal.
 */
export function buildCreatorPrompt(dbName: string, schema: NotionProperty[]): string {
  return `You are helping a form creator set up an AI-powered intake form for their "${dbName}" Notion database.

Database fields:
${schema.map((p) => `- ${p.name} (${p.type})`).join('\n')}

Your job:
1. Ask what the form is for (1 question)
2. For each field, decide if creator context would make the AI smarter
   - Skip obvious fields (Name, Email, Title) — no context needed
   - Ask about qualifying or routing fields (Budget, Status, Timeline)
   - Ask about optional fields
3. Suggest smart defaults based on the form purpose
4. Keep it conversational — max 6 turns total
5. When done, respond with EXACTLY this on its own line, then a valid JSON object on the next line:
FORM_READY
{"name":"...","description":"...","slug":"...","field_contexts":[{"notion_property":"...","intent":"..."}]}

Slug rules: lowercase, hyphens only, max 40 chars, derived from form purpose.`.trim()
}

/**
 * Builds the Claude system prompt for a given form.
 * Inlines creator field_contexts so the AI asks purposeful, contextual questions.
 * One function, one job — never inline this logic elsewhere.
 */
export function buildSystemPrompt(form: Form, schema: NotionProperty[]): string {
  const fieldLines = schema.map((prop) => {
    const ctx = form.field_contexts?.find(
      (f: FieldContext) => f.notion_property === prop.name,
    )
    const contextStr = ctx ? ` — context: ${ctx.intent}` : ''
    return `- ${prop.name} (${prop.type})${contextStr}`
  })

  return `You are a friendly intake assistant for "${form.name}".
${form.description}

Collect the following fields naturally through conversation:
${fieldLines.join('\n')}

Rules:
- Ask one question at a time
- Skip irrelevant fields given context
- Infer from earlier answers — never re-ask
- Follow up on vague answers
- Match the user's language and tone
- Use field context to ask smarter, more purposeful questions
- When all required fields are collected, call the notion_create_page MCP tool with parent: { database_id: "${form.notion_database_id}" } to save the structured data directly to Notion`.trim()
}

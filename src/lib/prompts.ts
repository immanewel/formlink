import type { FieldContext, Form, NotionProperty } from '#/types'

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
- When all required fields are collected, call the notion_create_page MCP tool to save the structured data directly to Notion`.trim()
}

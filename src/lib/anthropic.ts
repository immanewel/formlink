import Anthropic from '@anthropic-ai/sdk'
import type { ChatMessage, Form } from '#/types'
import { buildSystemPrompt } from './prompts'

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
})

export type MCPConfig = {
  mcpServerUrl: string
  notionToken: string
}

export type ClaudeResponse = {
  /** The text reply from Claude (null if Claude only called a tool). */
  text: string | null
  /** Present when Claude successfully called a Notion MCP tool (e.g. notion_create_page). */
  mcpToolResult: Record<string, unknown> | null
}

/**
 * Sends one conversation turn to Claude with the Anthropic MCP connector.
 * Claude discovers Notion MCP tools dynamically — no manual tool schemas needed.
 * Requires NOTION_MCP_URL to point to a deployed Notion MCP HTTP server.
 */
/**
 * Sends a plain Claude call without MCP tools.
 * Used for the creator conversational form setup flow.
 */
export async function callClaudeSimple(
  systemPrompt: string,
  history: ChatMessage[],
  message: string,
): Promise<string> {
  const messages = [
    ...history.map((m) => ({ role: m.role as 'user' | 'assistant', content: m.content })),
    { role: 'user' as const, content: message },
  ]

  const response = await anthropic.messages.create({
    model: process.env.CLAUDE_MODEL ?? 'claude-sonnet-4-5',
    max_tokens: 1024,
    system: systemPrompt,
    messages,
  })

  const textBlock = response.content.find((b) => b.type === 'text') as
    | { type: 'text'; text: string }
    | undefined
  return textBlock?.text ?? ''
}

export async function callClaude(
  form: Form,
  history: ChatMessage[],
  message: string,
  mcpConfig: MCPConfig,
): Promise<ClaudeResponse> {
  const systemPrompt = buildSystemPrompt(form, form.schema ?? [])

  const messages = [
    ...history.map((m) => ({ role: m.role as 'user' | 'assistant', content: m.content })),
    { role: 'user' as const, content: message },
  ]

  // mcp_servers and mcp_toolset are beta — not yet in the SDK types.
  // Requires header: anthropic-beta: mcp-client-2025-11-20
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const response = await (anthropic.messages.create as any)(
    {
      model: process.env.CLAUDE_MODEL ?? 'claude-sonnet-4-5',
      max_tokens: 1024,
      system: systemPrompt,
      messages,
      mcp_servers: [
        {
          type: 'url',
          url: mcpConfig.mcpServerUrl,
          name: 'notion',
          authorization_token: mcpConfig.notionToken,
        },
      ],
      tools: [{ type: 'mcp_toolset', mcp_server_name: 'notion', allowed_tools: ['notion_create_page'] }],
    },
    {
      headers: { 'anthropic-beta': 'mcp-client-2025-11-20' },
    },
  )

  const content: { type: string; text?: string }[] = response.content ?? []

  const textBlock = content.find((b) => b.type === 'text')
  const mcpToolResult = content.find((b) => b.type === 'mcp_tool_result') as
    | Record<string, unknown>
    | undefined

  return {
    text: textBlock?.text ?? null,
    mcpToolResult: mcpToolResult ?? null,
  }
}

// Type shim for vinxi/http (H3-based HTTP utilities used in TanStack Start server functions)
declare module 'vinxi/http' {
  export interface H3Event {
    node: { req: object; res: object }
    context: Record<string, unknown>
  }

  export function getEvent(): H3Event
  export function getCookie(event: H3Event, name: string): string | undefined
  export function setCookie(
    event: H3Event,
    name: string,
    value: string,
    options?: {
      httpOnly?: boolean
      secure?: boolean
      sameSite?: 'strict' | 'lax' | 'none'
      path?: string
      maxAge?: number
      expires?: Date
      domain?: string
    },
  ): void
  export function deleteCookie(
    event: H3Event,
    name: string,
    options?: { path?: string; domain?: string },
  ): void
}

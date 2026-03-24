import { getCookie, setCookie, deleteCookie } from '@tanstack/react-start/server'
import type { AppwriteUser } from '#/types'
import { createSessionClient } from './appwrite'

export const SESSION_COOKIE = 'formlink-session'

/**
 * Reads the session cookie and verifies it with Appwrite.
 * Returns the authenticated user or null.
 * Must only be called inside a server function handler.
 */
export async function getAuthUser(): Promise<AppwriteUser | null> {
  try {
    const sessionSecret = getCookie(SESSION_COOKIE)
    if (!sessionSecret) return null
    const { account } = createSessionClient(sessionSecret)
    const user = await account.get()
    return { $id: user.$id, email: user.email, name: user.name }
  } catch {
    return null
  }
}

/**
 * Sets the httpOnly session cookie in the current response.
 * Must only be called inside a server function handler.
 */
export function setSessionCookie(secret: string): void {
  setCookie(SESSION_COOKIE, secret, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 30, // 30 days
  })
}

/**
 * Clears the session cookie.
 * Must only be called inside a server function handler.
 */
export function clearSessionCookie(): void {
  deleteCookie(SESSION_COOKIE, { path: '/' })
}

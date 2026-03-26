import { createFileRoute, redirect } from '@tanstack/react-router'

// This route was the Appwrite OAuth callback. Replaced by /notion/callback.
// Kept as a stub so any stale bookmarks or cached redirects land somewhere safe.

export const Route = createFileRoute('/auth/callback')({
  beforeLoad: () => {
    throw redirect({ to: '/' })
  },
  component: () => null,
})

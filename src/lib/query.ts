import { QueryClient } from '@tanstack/react-query'

// Singleton QueryClient shared across the app.
// Each server request uses the same instance for Phase 0 — upgrade to
// per-request client in Phase 1 for full SSR hydration correctness.
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60, // 1 minute
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
})

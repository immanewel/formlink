import { HeadContent, Scripts, createRootRouteWithContext, useRouterState } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { TanStackRouterDevtoolsPanel } from '@tanstack/react-router-devtools'
import { TanStackDevtools } from '@tanstack/react-devtools'
import { QueryClientProvider } from '@tanstack/react-query'
import { ReactQueryDevtools } from '@tanstack/react-query-devtools'
import Footer from '../components/Footer'
import Header from '../components/Header'
import { queryClient } from '../lib/query'
import type { RouterContext } from '../types'

import appCss from '../styles.css?url'

// Runs before hydration to prevent theme flash.
const THEME_INIT_SCRIPT = `(function(){try{var stored=window.localStorage.getItem('theme');var mode=(stored==='light'||stored==='dark'||stored==='auto')?stored:'auto';var prefersDark=window.matchMedia('(prefers-color-scheme: dark)').matches;var resolved=mode==='auto'?(prefersDark?'dark':'light'):mode;var root=document.documentElement;root.classList.remove('light','dark');root.classList.add(resolved);if(mode==='auto'){root.removeAttribute('data-theme')}else{root.setAttribute('data-theme',mode)}root.style.colorScheme=resolved;}catch(e){}})();`

export const Route = createRootRouteWithContext<RouterContext>()({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { title: 'Formlink — AI-powered conversational intake' },
      { name: 'description', content: 'Replace static forms with AI conversations that write structured data directly into Notion.' },
    ],
    links: [
      { rel: 'icon', type: 'image/x-icon', href: '/favicon.ico' },
      { rel: 'stylesheet', href: appCss }
    ],
  }),
  shellComponent: RootDocument,
})

function NavigationProgress() {
  const isLoading = useRouterState({ select: (s) => s.isLoading })
  const [visible, setVisible] = useState(false)
  const [complete, setComplete] = useState(false)

  useEffect(() => {
    if (isLoading) {
      setVisible(true)
      setComplete(false)
    } else if (visible) {
      setComplete(true)
      const t = setTimeout(() => setVisible(false), 450)
      return () => clearTimeout(t)
    }
  }, [isLoading])

  if (!visible) return null

  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        zIndex: 99999,
        height: '2px',
        background: 'var(--lagoon)',
        boxShadow: '0 0 10px rgba(45,255,180,0.55)',
        width: complete ? '100%' : undefined,
        opacity: complete ? 0 : 1,
        transition: complete ? 'width 180ms ease, opacity 300ms ease 120ms' : undefined,
        animation: complete ? 'none' : 'nav-progress 8s ease-out forwards',
      }}
    />
  )
}

function RootDocument({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
        <HeadContent />
      </head>
      <body className="font-sans antialiased [overflow-wrap:anywhere]">
        <QueryClientProvider client={queryClient}>
          <NavigationProgress />
          <Header />
          {children}
          <Footer />
          <TanStackDevtools
            config={{ position: 'bottom-right' }}
            plugins={[{ name: 'Tanstack Router', render: <TanStackRouterDevtoolsPanel /> }]}
          />
          <ReactQueryDevtools initialIsOpen={false} />
        </QueryClientProvider>
        <Scripts />
      </body>
    </html>
  )
}

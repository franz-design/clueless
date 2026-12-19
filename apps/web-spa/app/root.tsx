import type { Route } from './+types/root'
import { client } from '@clueless/openapi-generator'
import { Header } from '@clueless/ui/components/layout/Header'
import { TooltipProvider } from '@clueless/ui/components/primitives/tooltip'
import { User2Icon } from '@clueless/ui/icons'
import { cn } from '@clueless/ui/lib/utils'
import { QueryClientProvider, useQuery } from '@tanstack/react-query'
import { useEffect, useMemo } from 'react'
import { isRouteErrorResponse, Link, Links, Meta, Outlet, Scripts, ScrollRestoration } from 'react-router'
import { Toaster } from 'sonner'
import { GamePendingPlayersDropdown } from '@/features/games/components/game-pending-players-dropdown'
import { useGameSession } from '@/features/games/hooks/use-game-session'
import { useGameWebSocket } from '@/features/games/hooks/use-game-websocket'
import { createGamesApiClient } from '@/features/games/utils/games-api'
import { queryClient } from '@/lib/query-client'
import ogImageSrc from './assets/images/capture.png'
import { HeaderRightProvider, useHeaderRightContent } from './contexts/header-right-context'
import useTheme from './hooks/useTheme'
import '@clueless/ui/globals.css'

const appOrigin = import.meta.env.VITE_APP_ORIGIN?.replace(/\/$/, '') ?? ''
const ogImageUrl = appOrigin ? `${appOrigin}${ogImageSrc}` : ogImageSrc

client.setConfig({
  baseUrl: import.meta.env.VITE_API_URL,
  credentials: 'include',
})

export const links: Route.LinksFunction = () => [
  { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
  {
    rel: 'preconnect',
    href: 'https://fonts.gstatic.com',
    crossOrigin: 'anonymous',
  },
  {
    rel: 'stylesheet',
    href: 'https://fonts.googleapis.com/css2?family=Inter:ital,opsz,wght@0,14..32,100..900;1,14..32,100..900&display=swap',
  },
]

export function Layout({ children }: { children: React.ReactNode }) {
  const [theme] = useTheme()

  useEffect(() => {
    document.body.classList.toggle('dark', theme === 'dark')
  }, [theme])

  return (
    <html lang="en">
      <head>
        <title>clueless</title>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="author" content="Lonestone" />
        <meta
          name="keywords"
          content="Lonestone, platform, create, share, ideas"
        />

        <meta
          name="description"
          content="Clueless. Codenames à l'envers : retrouve le mot secret qui relie les cartes."
        />
        <meta property="og:type" content="website" />
        <meta property="og:title" content="clueless" />
        <meta
          property="og:description"
          content="Clueless. Codenames à l'envers : retrouve le mot secret qui relie les cartes."
        />
        <meta property="og:image" content={ogImageUrl} />
        <meta property="og:image:alt" content="clueless" />
        {appOrigin ? <meta property="og:url" content={`${appOrigin}/`} /> : null}
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content="clueless" />
        <meta
          name="twitter:description"
          content="Clueless. Codenames à l'envers : retrouve le mot secret qui relie les cartes."
        />
        <meta name="twitter:image" content={ogImageUrl} />
        <Meta />
        <Links />
      </head>
      <body className="h-full flex flex-col">
        <div
          className="pointer-events-none fixed bottom-0 left-0 z-0 h-full w-full word-card-revealed-back-white rotate-[180deg]"
          aria-hidden
        />
        <div className="relative z-10 flex min-h-0 flex-1 flex-col">
          {children}
        </div>
        <Toaster position="top-center" />
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  )
}

function AppHeader() {
  const headerRight = useHeaderRightContent()
  const { playerName, gameId, playerId, creatorToken, isCreator, hasSession, isAdminSpectator } = useGameSession()

  const shouldFetchGameState = Boolean(gameId && playerId)
  const { data: fetchedGameState } = useQuery({
    queryKey: ['gameState', gameId, playerId],
    queryFn: () => {
      if (!gameId || !playerId)
        throw new Error('Missing gameId or playerId')
      return createGamesApiClient(playerId).getGameState(gameId)
    },
    enabled: shouldFetchGameState,
  })
  const { gameState: wsGameState } = useGameWebSocket({
    gameId: gameId ?? null,
    playerId: playerId ?? null,
    enabled: Boolean(gameId && playerId && hasSession),
  })
  const gameState = wsGameState ?? fetchedGameState ?? null

  const playerSide = gameState?.players.find(p => p.id === playerId)?.side ?? null
  const playerStyle
    = playerSide === 'red'
      ? 'bg-red'
      : playerSide === 'blue'
        ? 'bg-blue'
        : 'bg-black'

  const displayName = useMemo(() => playerName?.trim() || null, [playerName])

  const headerLeft = displayName
    ? (
        <span className="flex max-w-[min(28rem,calc(100vw-10rem))] items-center gap-2">
          <span
            className={cn(
              'flex min-w-0 max-w-[min(14rem,calc(100vw-12rem))] items-center gap-2 text-sm font-medium text-white rounded-full py-2 pl-3 pr-4',
              playerStyle,
            )}
          >
            <User2Icon className="size-4 shrink-0 opacity-80" aria-hidden />
            <span className="truncate" title={displayName}>
              {displayName}
            </span>
          </span>
          {!isAdminSpectator && isCreator && creatorToken && gameId && playerId && gameState
            ? (
                <GamePendingPlayersDropdown
                  gameId={gameId}
                  playerId={playerId}
                  creatorToken={creatorToken}
                  gameState={gameState}
                />
              )
            : null}
        </span>
      )
    : null

  return (
    <Header left={headerLeft} right={headerRight}>
      <Link
        to="/"
        className="text-xl font-bold tracking-tight transition-colors"
      >
        <div className="flex items-center justify-between gap-4 py-2 px-6 bg-white border rounded-xl shadow-[4px_4px_0px_0px_#AEC0E0] -rotate-2">
          <span className="rotate-2">clueless</span>
        </div>
      </Link>
    </Header>
  )
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <HeaderRightProvider>
          <AppHeader />
          <main className="flex min-h-0 flex-1 flex-col overflow-y-auto">
            <Outlet />
          </main>
        </HeaderRightProvider>
      </TooltipProvider>
    </QueryClientProvider>
  )
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  let message = 'Oops!'
  let details = 'An unexpected error occurred.'
  let stack: string | undefined

  if (isRouteErrorResponse(error)) {
    message = error.status === 404 ? '404' : 'Error'
    details
      = error.status === 404
        ? 'The requested page could not be found.'
        : error.statusText || details
  }
  else if (import.meta.env.DEV && error && error instanceof Error) {
    details = error.message
    stack = error.stack
  }

  return (
    <main className="pt-16 p-4 container mx-auto">
      <h1>{message}</h1>
      <p>{details}</p>
      {stack && (
        <pre className="w-full p-4 overflow-x-auto">
          <code>{stack}</code>
        </pre>
      )}
    </main>
  )
}

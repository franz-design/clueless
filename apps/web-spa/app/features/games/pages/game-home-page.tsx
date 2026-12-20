import { Button } from '@clueless/ui/components/primitives/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@clueless/ui/components/primitives/card'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import logoSrc from '@/assets/images/logo.svg'
import { HowToPlayPanel } from '../components/how-to-play-panel'
import { fetchPublicOngoingGames } from '../index'

export default function GameHomePage() {
  const { data: publicGames, isLoading, isError } = useQuery({
    queryKey: ['publicGames'],
    queryFn: () => fetchPublicOngoingGames(),
  })

  return (
    <div className="w-full flex flex-col items-center gap-14 px-4 pt-0 pb-24 sm:px-6">
      <header className="flex flex-col items-center gap-6 text-center">
        <h1>
          <img src={logoSrc} alt="clueless" className="h-11 w-auto sm:h-14" />
        </h1>
        <p className="max-w-[560px] text-[17px] leading-snug text-primary-foreground">
          Un mot relie les cartes. À vous de le trouver.
        </p>
        <div className="mt-2 flex flex-wrap justify-center gap-5">
          <Button asChild variant="red" size="lg" className="h-[52px] px-8 text-base">
            <Link to="/games/new">Créer une partie</Link>
          </Button>
          <Button asChild size="lg" className="h-[52px] bg-white px-8 text-base hover:bg-white">
            <Link to="/games/join">Rejoindre une partie</Link>
          </Button>
        </div>
      </header>

      <div className="w-full max-w-5xl">
        <HowToPlayPanel />
      </div>

      <Card className="w-full max-w-5xl">
        <CardHeader>
          <CardTitle>Parties publiques en cours</CardTitle>
          <CardDescription>
            Rejoignez une partie ouverte à tous
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {isLoading && <p className="text-sm text-muted-foreground">Chargement...</p>}
          {isError && <p className="text-sm text-destructive">Impossible de charger les parties publiques.</p>}
          {!isLoading && !isError && (publicGames?.length ?? 0) === 0 && (
            <p className="text-sm text-muted-foreground">Aucune partie publique pour l’instant. Créez la vôtre et ouvrez-la à tous.</p>
          )}
          {(publicGames ?? []).map((game) => {
            const isFull = game.currentPlayersCount >= game.maxPlayers
            return (
              <div key={game.id} className="flex items-center justify-between gap-3 rounded-md border p-3">
                <div className="flex flex-col">
                  <p className="font-medium">{game.creatorPseudo}</p>
                  <p className="text-xs text-muted-foreground">
                    {game.status === 'LOBBY' ? 'Lobby' : 'En cours'}
                    {' '}
                    -
                    {game.currentPlayersCount}
                    /
                    {game.maxPlayers}
                    {' '}
                    joueurs
                  </p>
                </div>
                <Button asChild disabled={isFull}>
                  <Link to={`/games/${game.id}/join`}>{isFull ? 'Complet' : 'Rejoindre'}</Link>
                </Button>
              </div>
            )
          })}
        </CardContent>
      </Card>
    </div>
  )
}

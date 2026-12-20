import { Button } from '@clueless/ui/components/primitives/button'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@clueless/ui/components/primitives/form'
import { Input } from '@clueless/ui/components/primitives/input'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { useNavigate } from 'react-router'
import { z } from 'zod'
import {
  createGamesApiClient,
  useGameSession,
} from '../index'
import { PSEUDO_MAX_LENGTH } from '../types'

const joinGameSchema = z.object({
  gameId: z.uuid('Code de partie invalide'),
  pseudo: z.string().min(1, 'Le pseudo est requis').max(PSEUDO_MAX_LENGTH, `Maximum ${PSEUDO_MAX_LENGTH} caractères`),
})

type JoinGameFormData = z.infer<typeof joinGameSchema>

export default function GameJoinPage() {
  const navigate = useNavigate()
  const { setSession, playerName } = useGameSession()

  const { mutate: joinGame, isPending, error } = useMutation({
    mutationFn: async (data: JoinGameFormData) => {
      const api = createGamesApiClient('')
      const response = await api.joinGame(data.gameId, data.pseudo)
      return { ...response, gameId: data.gameId }
    },
    onSuccess: (response, variables) => {
      setSession({
        playerId: response.playerId,
        gameId: response.gameId,
        playerName: variables.pseudo,
      })
      navigate(`/games/${response.gameId}`)
    },
  })

  const form = useForm<JoinGameFormData>({
    resolver: zodResolver(joinGameSchema),
    defaultValues: { gameId: '', pseudo: playerName || '' },
  })

  const handleSubmit = (data: JoinGameFormData) => {
    joinGame(data)
  }

  return (
    <div className="flex flex-grow w-full min-h-full flex-col items-center justify-center p-4">
      <div className="flex w-full max-w-md flex-col gap-6 items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold tracking-tight">Rejoindre une partie</h1>
          <p className="mt-2 text-muted-foreground">
            Entrez le code de la partie et votre pseudo
          </p>
        </div>

        <Form {...form}>
          <form className="flex w-full flex-col gap-6" onSubmit={form.handleSubmit(handleSubmit)}>
            <FormField
              control={form.control}
              name="gameId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel htmlFor="gameId">Code de la partie</FormLabel>
                  <FormControl>
                    <Input
                      id="gameId"
                      {...field}
                      placeholder="ex: 550e8400-e29b-41d4-a716-446655440000"
                      autoComplete="off"
                      disabled={isPending}
                      autoFocus
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="pseudo"
              render={({ field }) => (
                <FormItem>
                  <FormLabel htmlFor="pseudo">Pseudo</FormLabel>
                  <FormControl>
                    <Input
                      id="pseudo"
                      {...field}
                      placeholder="Votre pseudo"
                      maxLength={PSEUDO_MAX_LENGTH}
                      autoComplete="username"
                      disabled={isPending}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {error && (
              <p className="text-sm font-medium text-destructive">
                {error instanceof Error ? error.message : 'Une erreur est survenue'}
              </p>
            )}

            <Button type="submit" className="w-full" disabled={isPending}>
              {isPending ? 'Connexion...' : 'Rejoindre la partie'}
            </Button>
          </form>
        </Form>
      </div>
    </div>
  )
}

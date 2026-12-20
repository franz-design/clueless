import type { ReactNode } from 'react'
import type { GameRules } from '../types'
import { Button } from '@clueless/ui/components/primitives/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@clueless/ui/components/primitives/dialog'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@clueless/ui/components/primitives/tooltip'
import { CircleHelp } from 'lucide-react'
import { SECRET_WORD_MIN_LETTERS, WINNING_SCORE } from '../types'

export interface GameRulesDialogProps {
  rules: GameRules
  /** Element that opens the dialog. Defaults to the round help icon button with its tooltip. */
  trigger?: ReactNode
}

export function GameRulesDialog({ rules, trigger }: GameRulesDialogProps) {
  const isCoop = rules.playMode === 'coop'

  return (
    <Dialog>
      {trigger
        ? <DialogTrigger asChild>{trigger}</DialogTrigger>
        : (
            <Tooltip>
              <TooltipTrigger asChild>
                <DialogTrigger asChild>
                  <Button type="button" variant="outline" size="icon" className="max-lg:size-8" aria-label="Règles de la partie">
                    <CircleHelp className="size-4" />
                  </Button>
                </DialogTrigger>
              </TooltipTrigger>
              <TooltipContent>
                Règles de la partie
              </TooltipContent>
            </Tooltip>
          )}
      <DialogContent className="max-h-[85vh] overflow-auto">
        <DialogHeader>
          <DialogTitle>Règles</DialogTitle>
          <DialogDescription>
            {isCoop
              ? 'Mode coopératif : trouvez ensemble le mot secret de chaque indice.'
              : 'Deux équipes s’affrontent pour atteindre le score de victoire.'}
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-3 text-sm">
          <section>
            <h3 className="font-bold">Principe</h3>
            <p>
              L’espion choisit au moins
              {' '}
              {rules.minCardsPerClue}
              {' '}
              cartes et un mot secret qui les relie. Les agents voient le motif du mot et ont
              {' '}
              {rules.attemptsCount}
              {' '}
              {`${rules.attemptsCount > 1 ? 'essais' : 'essai'}.`}
            </p>
          </section>
          <section>
            <h3 className="font-bold">Mot secret</h3>
            <ul className="list-disc pl-5">
              <li>
                Au moins
                {' '}
                {SECRET_WORD_MIN_LETTERS}
                {' '}
                lettres, tirets autorisés.
              </li>
              <li>Lettres et tirets uniquement, un seul mot.</li>
              <li>Interdit s’il est identique à un mot de la grille (casse et accents ignorés).</li>
            </ul>
          </section>
          <section>
            <h3 className="font-bold">Score</h3>
            <p>
              Un indice trouvé rapporte
              {' '}
              <span className="font-semibold">cartes × 2 + lettres</span>
              {' '}
              (12 lettres maximum comptent).
              {isCoop
                ? ` Il faut atteindre ${WINNING_SCORE} points ensemble. Si la grille s’épuise avant, la partie est perdue.`
                : ` La première équipe à ${WINNING_SCORE} points gagne. Un vol rapporte les mêmes points à l’équipe adverse.`}
            </p>
          </section>
          {!isCoop && (
            <section>
              <h3 className="font-bold">Vol et passer</h3>
              <p>
                Si les agents n’ont plus d’essais, ou s’ils passent, l’autre équipe a une chance de voler le mot.
                Un agent peut passer pour abandonner les essais restants.
              </p>
            </section>
          )}
          {isCoop && (
            <section>
              <h3 className="font-bold">Passer</h3>
              <p>
                L’agent peut passer pour abandonner l’indice. Il n’y a pas de vol : le mot reste secret et un nouvel indice commence.
                L’espion change à chaque tour.
              </p>
            </section>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}

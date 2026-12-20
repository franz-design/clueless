import type { ReactNode } from 'react'
import { cn } from '@clueless/ui/lib/utils'
import { ArrowDown, ArrowUpRight, Eye, Trophy, Users } from 'lucide-react'
import { DEFAULT_GAME_RULES, SECRET_WORD_MIN_LETTERS, WINNING_SCORE } from '../types'
import { GameRulesDialog } from './game-rules-dialog'
import { HintPattern } from './hint-pattern'
import { WordCard } from './word-card'

/** Example clue shown in the illustrations: three cards linked by one secret word. */
const EXAMPLE_GRID = [
  { word: 'PLAGE', isSelected: true },
  { word: 'MONTRE', isSelected: false },
  { word: 'SOLEIL', isSelected: true },
  { word: 'PIANO', isSelected: false },
  { word: 'GLACE', isSelected: true },
  { word: 'FORÊT', isSelected: false },
]
const EXAMPLE_SELECTED_WORDS = EXAMPLE_GRID.filter(card => card.isSelected).map(card => card.word)
const EXAMPLE_SECRET_WORD = 'VACANCES'
/** Easy difficulty: first and last letters shown. */
const EXAMPLE_PATTERN = 'v______s'
const EXAMPLE_TYPED_LETTERS = 'aca'
const EXAMPLE_ATTEMPTS_LEFT = 2

export function HowToPlayPanel() {
  return (
    <section
      aria-labelledby="how-to-play-title"
      className="flex flex-col gap-8 rounded-3xl bg-[#1E2A3B] px-5 py-6 text-white sm:px-11 sm:pt-11 sm:pb-9"
    >
      <div className="flex flex-col gap-2">
        <h2 id="how-to-play-title" className="text-[32px] leading-tight font-extrabold tracking-tight">
          Comment on joue
        </h2>
        <p className="text-base text-[#AEC0E0]">
          Deux équipes, un espion chacune. Une partie se joue en quelques minutes.
        </p>
      </div>

      <ol className="flex flex-col gap-6 md:flex-row">
        <HowToPlayStep
          number={1}
          title="L’espion choisit des cartes"
          description={`Au moins ${DEFAULT_GAME_RULES.minCardsPerClue} cartes de la grille, qu’un même mot peut relier.`}
          illustration={(
            <div className="grid w-full max-w-[290px] grid-cols-3 gap-2.5" aria-hidden>
              {EXAMPLE_GRID.map((card, index) => (
                <div key={card.word} className={cn(!card.isSelected && 'opacity-40')}>
                  <WordCard
                    word={card.word}
                    wordIndex={index}
                    validatedBy={null}
                    isSelected={card.isSelected}
                    isSelectable={false}
                    size="sm"
                  />
                </div>
              ))}
            </div>
          )}
        />
        <HowToPlayStep
          number={2}
          title="…et un mot secret qui les relie"
          description={`Lui seul le connaît. Au moins ${SECRET_WORD_MIN_LETTERS} lettres, et rien d’autre pour aider son équipe.`}
          illustration={(
            <div className="flex flex-col items-center gap-3.5" aria-hidden>
              <div className="flex gap-2 text-xs font-extrabold tracking-wide text-[#C5D2E6]">
                {EXAMPLE_SELECTED_WORDS.map(word => (
                  <span key={word} className="rounded-md border border-[#536782] px-2.5 py-1">{word}</span>
                ))}
              </div>
              <ArrowDown className="size-5 text-[#849CBB]" strokeWidth={2.5} />
              <div className="flex items-center gap-2.5 rounded-[10px] bg-white px-5 py-3 text-[22px] font-extrabold tracking-[0.08em] text-[#1E2A3B] shadow-[4px_4px_0_0_#DB1C45]">
                <Eye className="size-5 text-red" strokeWidth={2.5} />
                {EXAMPLE_SECRET_WORD}
              </div>
            </div>
          )}
        />
        <HowToPlayStep
          number={3}
          title="Son équipe le devine"
          description="En voyant les cartes, la longueur du mot et, selon la difficulté, quelques lettres."
          illustration={(
            <div className="flex flex-col items-center gap-4" aria-hidden>
              <HintPattern pattern={EXAMPLE_PATTERN} typedLetters={EXAMPLE_TYPED_LETTERS} isFocused size="sm" className="flex-nowrap text-[#1E2A3B]" />
              <div className="flex items-center gap-2 text-[13px] text-[#C5D2E6]">
                {Array.from({ length: DEFAULT_GAME_RULES.attemptsCount }, (_, index) => (
                  <span
                    key={index}
                    className={cn(
                      'size-2.5 rounded-full',
                      index < EXAMPLE_ATTEMPTS_LEFT ? 'bg-white' : 'border-2 border-[#536782]',
                    )}
                  />
                ))}
                <span>
                  {EXAMPLE_ATTEMPTS_LEFT}
                  {' '}
                  essais restants
                </span>
              </div>
            </div>
          )}
        />
      </ol>

      <div className="flex flex-wrap items-center gap-x-7 gap-y-3 border-t border-[#36465E] pt-6 text-[15px] text-[#C5D2E6]">
        <HowToPlayFact icon={<ArrowUpRight />}>Raté ? L’équipe adverse peut voler le mot</HowToPlayFact>
        <HowToPlayFact icon={<Trophy />}>
          Premiers à
          {' '}
          {WINNING_SCORE}
          {' '}
          points
        </HowToPlayFact>
        <HowToPlayFact icon={<Users />}>À deux : mode coop</HowToPlayFact>
        <GameRulesDialog
          rules={DEFAULT_GAME_RULES}
          trigger={(
            <button
              type="button"
              className="ml-auto inline-flex min-h-11 cursor-pointer items-center font-bold text-white underline underline-offset-4 hover:text-[#AEC0E0]"
            >
              Toutes les règles →
            </button>
          )}
        />
      </div>
    </section>
  )
}

interface HowToPlayStepProps {
  number: number
  title: string
  description: string
  illustration: ReactNode
}

function HowToPlayStep({ number, title, description, illustration }: HowToPlayStepProps) {
  return (
    <li className="flex min-w-0 flex-1 flex-col gap-4">
      <div className="flex h-[210px] items-center justify-center rounded-2xl bg-[#283850] px-3">
        {illustration}
      </div>
      <div className="flex items-start gap-3">
        <span className="flex size-[30px] flex-none items-center justify-center rounded-full bg-red text-[15px] font-extrabold" aria-hidden>
          {number}
        </span>
        <div className="flex flex-col gap-1">
          <h3 className="text-[19px] leading-[30px] font-bold">{title}</h3>
          <p className="text-[15px] leading-normal text-[#C5D2E6]">{description}</p>
        </div>
      </div>
    </li>
  )
}

function HowToPlayFact({ icon, children }: { icon: ReactNode, children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-2 [&_svg]:size-[18px] [&_svg]:text-[#F0506F]">
      {icon}
      {children}
    </span>
  )
}

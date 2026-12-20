import type { GameTimelineSidebarProps } from './game-timeline-sidebar'
import { Button } from '@clueless/ui/components/primitives/button'
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from '@clueless/ui/components/primitives/sheet'
import { cn } from '@clueless/ui/lib/utils'
import { MessageCircle } from 'lucide-react'
import { useState } from 'react'
import { GameTimelineSidebar } from './game-timeline-sidebar'

export interface GameTimelineSheetProps extends Omit<GameTimelineSidebarProps, 'className' | 'id' | 'onHideTimeline'> {
  className?: string
}

/**
 * History and chat for narrow screens, where the play sidebar has no room: a header button
 * opens them in a side sheet, with a dot when someone else wrote since it was last open.
 */
export function GameTimelineSheet({ className, ...sidebarProps }: GameTimelineSheetProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [seenAt, setSeenAt] = useState(() => new Date().toISOString())
  const { items, currentPlayerId } = sidebarProps
  const hasUnread = !isOpen && items.some(item =>
    item.type === 'chat' && item.triggeredBy !== currentPlayerId && item.createdAt > seenAt,
  )

  const handleOpenChange = (nextIsOpen: boolean): void => {
    setIsOpen(nextIsOpen)
    setSeenAt(new Date().toISOString())
  }

  return (
    <Sheet open={isOpen} onOpenChange={handleOpenChange}>
      <SheetTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="icon"
          className={cn('relative max-lg:size-8', className)}
          aria-label={hasUnread ? 'Historique et chat, nouveaux messages' : 'Historique et chat'}
        >
          <MessageCircle className="size-4" />
          {hasUnread && (
            <span className="absolute -top-1 -right-1 size-3 rounded-full border-2 border-background bg-red" aria-hidden />
          )}
        </Button>
      </SheetTrigger>
      <SheetContent side="right" className="flex w-[min(22rem,calc(100vw-2rem))] flex-col gap-0 p-0" aria-describedby={undefined}>
        <SheetTitle className="sr-only">Historique et chat</SheetTitle>
        <GameTimelineSidebar
          {...sidebarProps}
          className="m-0 flex h-full w-full rounded-none border-0"
        />
      </SheetContent>
    </Sheet>
  )
}

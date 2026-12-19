import { useLayoutEffect } from 'react'

const TIMELINE_ID = 'game-timeline-sidebar'
const WORD_GRID_SELECTOR = '[data-word-grid]'

function alignTimelineToGrid(): void {
  const grid = document.querySelector(WORD_GRID_SELECTOR)
  const sidebar = document.getElementById(TIMELINE_ID)
  if (!(grid instanceof HTMLElement) || !(sidebar instanceof HTMLElement))
    return

  const gridBottom = grid.getBoundingClientRect().bottom
  const sidebarTop = sidebar.getBoundingClientRect().top
  sidebar.style.height = `${Math.max(0, gridBottom - sidebarTop)}px`
}

function clearTimelineHeight(): void {
  const sidebar = document.getElementById(TIMELINE_ID)
  if (sidebar)
    sidebar.style.height = ''
}

/**
 * Keeps the play chat as tall as the word grid: its bottom edge follows the grid.
 */
export function useTimelineHeightToGrid(isTimelineVisible: boolean): void {
  useLayoutEffect(() => {
    if (!isTimelineVisible) {
      clearTimelineHeight()
      return
    }

    alignTimelineToGrid()

    const grid = document.querySelector(WORD_GRID_SELECTOR)
    const observer = new ResizeObserver(() => {
      alignTimelineToGrid()
    })
    if (grid)
      observer.observe(grid)

    window.addEventListener('resize', alignTimelineToGrid)
    window.addEventListener('scroll', alignTimelineToGrid, true)

    return () => {
      observer.disconnect()
      window.removeEventListener('resize', alignTimelineToGrid)
      window.removeEventListener('scroll', alignTimelineToGrid, true)
      clearTimelineHeight()
    }
  }, [isTimelineVisible])
}

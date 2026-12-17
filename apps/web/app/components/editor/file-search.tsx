'use client'

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ChevronDown, ChevronUp, Search, X } from 'lucide-react'
import { cn } from '@/lib/utils'

export interface SearchMatch {
  start: number
  end: number
}
interface Props {
  text: string
  onHighlights: (matches: SearchMatch[], active: number) => void
  onOpen?: () => void
  isShortcutTarget?: (target: EventTarget | null) => boolean
  contextLabel?: string
}

/** A compact toolbar action with a floating find panel. */
export function FileSearch({
  text,
  onHighlights,
  onOpen,
  isShortcutTarget,
  contextLabel,
}: Props) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [caseSensitive, setCaseSensitive] = useState(false)
  const [wholeWord, setWholeWord] = useState(false)
  const [regex, setRegex] = useState(false)
  const [current, setCurrent] = useState(0)
  const [position, setPosition] = useState<{
    top: number
    left: number
    width: number
  } | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const openRef = useRef(onOpen)
  const highlightsRef = useRef(onHighlights)
  const moveRef = useRef<(direction: number) => void>(() => {})
  const instanceRef = useRef({})
  const shortcutTargetRef = useRef(isShortcutTarget)
  openRef.current = onOpen
  highlightsRef.current = onHighlights
  shortcutTargetRef.current = isShortcutTarget

  const show = () => {
    window.dispatchEvent(
      new CustomEvent('jsonrock-file-search-open', {
        detail: instanceRef.current,
      })
    )
    openRef.current?.()
    setOpen(true)
    requestAnimationFrame(() => {
      inputRef.current?.focus()
      inputRef.current?.select()
    })
  }
  const showRef = useRef(show)
  showRef.current = show

  useEffect(() => {
    const onAnotherSearch = (event: Event) => {
      if ((event as CustomEvent).detail !== instanceRef.current) setOpen(false)
    }
    window.addEventListener('jsonrock-file-search-open', onAnotherSearch)
    return () =>
      window.removeEventListener('jsonrock-file-search-open', onAnotherSearch)
  }, [])

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      const belongsHere =
        event.target === inputRef.current ||
        !shortcutTargetRef.current ||
        shortcutTargetRef.current(event.target)
      if (!belongsHere) return
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'f') {
        event.preventDefault()
        event.stopImmediatePropagation()
        showRef.current()
      } else if (
        open &&
        (event.key === 'F3' ||
          ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'g'))
      ) {
        event.preventDefault()
        event.stopImmediatePropagation()
        moveRef.current(event.shiftKey ? -1 : 1)
        inputRef.current?.focus()
      } else if (open && event.key === 'Escape') {
        event.preventDefault()
        setOpen(false)
      }
    }
    window.addEventListener('keydown', handleKey, true)
    return () => window.removeEventListener('keydown', handleKey, true)
  }, [open])

  useLayoutEffect(() => {
    if (!open) return
    const update = () => {
      const trigger = triggerRef.current?.getBoundingClientRect()
      if (!trigger) return
      const width = Math.min(500, window.innerWidth - 16)
      setPosition({
        top: trigger.bottom + 6,
        left: Math.max(
          8,
          Math.min(trigger.right - width, window.innerWidth - width - 8)
        ),
        width,
      })
    }
    update()
    window.addEventListener('resize', update)
    window.addEventListener('scroll', update, true)
    return () => {
      window.removeEventListener('resize', update)
      window.removeEventListener('scroll', update, true)
    }
  }, [open])

  const result = useMemo(() => {
    if (!query) return { matches: [] as SearchMatch[], error: '' }
    try {
      const pattern = regex
        ? query
        : query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      const expression = new RegExp(pattern, caseSensitive ? 'gu' : 'giu')
      const matches: SearchMatch[] = []
      const word = (char: string | undefined) =>
        !!char && /[\p{L}\p{N}_]/u.test(char)
      let match: RegExpExecArray | null
      while (
        (match = expression.exec(text)) !== null &&
        matches.length < 10000
      ) {
        if (match[0].length === 0) {
          if (match.index >= text.length) break
          expression.lastIndex =
            match.index +
            ((text.codePointAt(match.index) ?? 0) > 0xffff ? 2 : 1)
          continue
        }
        const start = match.index
        const end = start + match[0].length
        if (!wholeWord || (!word(text[start - 1]) && !word(text[end])))
          matches.push({ start, end })
      }
      return { matches, error: '' }
    } catch {
      return {
        matches: [] as SearchMatch[],
        error: 'Invalid regular expression',
      }
    }
  }, [text, query, regex, caseSensitive, wholeWord])

  const index = Math.min(current, Math.max(0, result.matches.length - 1))
  moveRef.current = (direction) => {
    if (result.matches.length)
      setCurrent(
        (index + direction + result.matches.length) % result.matches.length
      )
  }
  useEffect(() => {
    highlightsRef.current(
      open ? result.matches : [],
      open && result.matches.length ? index : -1
    )
  }, [open, result.matches, index])
  useEffect(() => () => highlightsRef.current([], -1), [])

  const toggleClass = (active: boolean) =>
    cn(
      'inline-flex h-8 min-w-8 items-center justify-center rounded px-1 text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jr-accent)]',
      active
        ? 'bg-[var(--jr-accent-soft)] text-[var(--jr-accent-hover)]'
        : 'text-[var(--jr-muted)] hover:bg-[var(--jr-hover)]'
    )
  const keepFocus = (event: React.MouseEvent<HTMLButtonElement>) =>
    event.preventDefault()

  return (
    <>
      <button
        ref={triggerRef}
        type='button'
        aria-label='Find in file'
        aria-expanded={open}
        title='Find in file (Ctrl/⌘+F)'
        onClick={show}
        className='inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-[var(--jr-muted)] hover:bg-[var(--jr-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jr-accent)]'
      >
        <Search size={16} />
      </button>
      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role='search'
            aria-label='Find in file'
            style={
              position
                ? { position: 'fixed', ...position }
                : { position: 'fixed', visibility: 'hidden' }
            }
            className='z-[200] flex flex-wrap items-center gap-1 rounded-lg border border-[var(--jr-border)] bg-[var(--jr-surface)] p-1.5 text-[var(--jr-text)] shadow-lg'
          >
            {contextLabel && (
              <span className='px-1 text-xs font-medium text-[var(--jr-muted)]'>
                {contextLabel}
              </span>
            )}
            <input
              ref={inputRef}
              aria-label='Find text'
              placeholder='Find'
              value={query}
              onChange={(event) => {
                setQuery(event.target.value)
                setCurrent(0)
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault()
                  moveRef.current(event.shiftKey ? -1 : 1)
                }
              }}
              className='h-8 min-w-[110px] flex-1 rounded border border-[var(--jr-border)] bg-[var(--jr-bg)] px-2 text-sm outline-none focus:border-[var(--jr-accent)]'
            />
            <button
              type='button'
              aria-label='Match case'
              aria-pressed={caseSensitive}
              title='Match case'
              className={toggleClass(caseSensitive)}
              onMouseDown={keepFocus}
              onClick={() => {
                setCaseSensitive(!caseSensitive)
                setCurrent(0)
              }}
            >
              Aa
            </button>
            <button
              type='button'
              aria-label='Match whole word'
              aria-pressed={wholeWord}
              title='Match whole word'
              className={toggleClass(wholeWord)}
              onMouseDown={keepFocus}
              onClick={() => {
                setWholeWord(!wholeWord)
                setCurrent(0)
              }}
            >
              <span className='underline'>ab</span>
            </button>
            <button
              type='button'
              aria-label='Use regular expression'
              aria-pressed={regex}
              title='Use regular expression'
              className={toggleClass(regex)}
              onMouseDown={keepFocus}
              onClick={() => {
                setRegex(!regex)
                setCurrent(0)
              }}
            >
              .*
            </button>
            <span
              role='status'
              className='min-w-[58px] text-center text-xs text-[var(--jr-muted)]'
            >
              {result.error ||
                (!query
                  ? 'Find in file'
                  : result.matches.length
                    ? `${index + 1} of ${result.matches.length}${result.matches.length === 10000 ? '+' : ''}`
                    : 'No results')}
            </span>
            <button
              type='button'
              aria-label='Previous match'
              disabled={!result.matches.length}
              onMouseDown={keepFocus}
              onClick={() => moveRef.current(-1)}
              className={cn(toggleClass(false), 'disabled:opacity-40')}
            >
              <ChevronUp size={16} />
            </button>
            <button
              type='button'
              aria-label='Next match'
              disabled={!result.matches.length}
              onMouseDown={keepFocus}
              onClick={() => moveRef.current(1)}
              className={cn(toggleClass(false), 'disabled:opacity-40')}
            >
              <ChevronDown size={16} />
            </button>
            <button
              type='button'
              aria-label='Close search'
              onMouseDown={keepFocus}
              onClick={() => setOpen(false)}
              className={toggleClass(false)}
            >
              <X size={16} />
            </button>
          </div>,
          document.body
        )}
    </>
  )
}

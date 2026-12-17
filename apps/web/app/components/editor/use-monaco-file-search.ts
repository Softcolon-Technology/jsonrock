'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type { editor } from 'monaco-editor'
import type { SearchMatch } from './file-search'
import './file-search.css'

/** Apply visual search decorations without changing editor selection or contents. */
export function useMonacoFileSearch() {
  const editorRef = useRef<editor.IStandaloneCodeEditor | null>(null)
  const decorationsRef = useRef<editor.IEditorDecorationsCollection | null>(
    null
  )
  const listenersRef = useRef<{ dispose: () => void }[]>([])
  const latestRef = useRef<{ matches: SearchMatch[]; active: number }>({
    matches: [],
    active: -1,
  })
  const [text, setText] = useState('')

  const applyHighlights = useCallback(
    (matches: SearchMatch[], active: number) => {
      latestRef.current = { matches, active }
      const instance = editorRef.current
      const model = instance?.getModel()
      if (!instance || !model) return
      try {
        if (!decorationsRef.current)
          decorationsRef.current = instance.createDecorationsCollection()
        const decorations = matches.map((match, index) => {
          const from = model.getPositionAt(match.start)
          const to = model.getPositionAt(match.end)
          return {
            range: {
              startLineNumber: from.lineNumber,
              startColumn: from.column,
              endLineNumber: to.lineNumber,
              endColumn: to.column,
            },
            options: {
              inlineClassName:
                index === active
                  ? 'jr-search-match jr-search-match-active'
                  : 'jr-search-match',
            },
          }
        })
        decorationsRef.current.set(decorations)
        if (active >= 0 && decorations[active])
          instance.revealRangeInCenterIfOutsideViewport(
            decorations[active].range
          )
      } catch {
        // Monaco may have been disposed while the editor pane was being switched.
      }
    },
    []
  )

  const attach = useCallback(
    (instance: editor.IStandaloneCodeEditor) => {
      try {
        decorationsRef.current?.clear()
      } catch {
        /* editor was disposed */
      }
      listenersRef.current.forEach((listener) => listener.dispose())
      listenersRef.current = []
      decorationsRef.current = null
      editorRef.current = instance
      const sync = () => {
        if (instance.getModel()) setText(instance.getValue())
      }
      sync()
      listenersRef.current.push(
        instance.onDidChangeModelContent(sync),
        instance.onDidChangeModel(sync),
        instance.onDidDispose(() => {
          if (editorRef.current === instance) {
            editorRef.current = null
            decorationsRef.current = null
          }
        })
      )
      applyHighlights(latestRef.current.matches, latestRef.current.active)
    },
    [applyHighlights]
  )

  useEffect(
    () => () => {
      listenersRef.current.forEach((listener) => listener.dispose())
      listenersRef.current = []
      try {
        decorationsRef.current?.clear()
      } catch {
        /* editor was disposed */
      }
      decorationsRef.current = null
      editorRef.current = null
    },
    []
  )

  return { text, attach, onHighlights: applyHighlights }
}

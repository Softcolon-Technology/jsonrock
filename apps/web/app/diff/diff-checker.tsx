'use client'

import React, { useState, useCallback, useRef, useEffect } from 'react'
import { DiffEditor, type BeforeMount } from '@monaco-editor/react'
import { useTheme } from 'next-themes'
import {
  ArrowRightLeft,
  Save,
  FolderOpen,
  Eraser,
  Braces,
  Plus,
  Minus,
  Equal,
  AlertCircle,
  CheckCircle2,
  X,
  GitCompareArrows,
  Upload,
  Download,
  Copy,
  ChevronUp,
  ChevronDown,
  Check,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { saveDiff, updateDiff, type DiffRecord } from '@/lib/diff-db'
import { Button } from '../components/ui/button'
import { Checkbox } from '../components/ui/checkbox'
import { Pill } from '../components/ui/pill'
import { SegmentedControl } from '../components/ui/segmented-control'
import { DropdownMenu } from '../components/ui/dropdown-menu'
import { ConfirmDialog } from '../components/ui/confirm-dialog'
import { Dialog, DialogFooter, DialogHeader } from '../components/ui/dialog'
import { FileSearch } from '../components/editor/file-search'
import { useMonacoFileSearch } from '../components/editor/use-monaco-file-search'
import DiffHeader from './diff-header'
import SavedDiffsModal from './saved-diffs-modal'
import type { DiffStatsResult } from './diff-worker'
import { formatJsonPairLosslessly } from '@/lib/lossless-json'
import {
  compareCsv,
  compareJsonStructure,
  type StructuredChange,
} from '@/lib/diff-structured'
import type { editor as MonacoEditor } from 'monaco-editor'

/** Replace content as an editor edit, keeping the model alive and undoable. */
function replaceEditorText(
  editor: MonacoEditor.IStandaloneCodeEditor,
  value: string
) {
  const model = editor.getModel()
  if (!model || model.getValue() === value) return
  editor.pushUndoStop()
  editor.executeEdits('diff-checker', [
    { range: model.getFullModelRange(), text: value },
  ])
  if (value.includes('\n'))
    model.setEOL(
      (value.includes('\r\n') ? 1 : 0) as MonacoEditor.EndOfLineSequence
    )
  editor.pushUndoStop()
}

// ─── Language auto-detection ──────────────────────────────────────────────────
function detectLanguage(text: string): string | null {
  const trimmed = text.trim()
  if (!trimmed) return null

  if (/^[\[{]/.test(trimmed)) {
    try {
      JSON.parse(trimmed)
      return 'json'
    } catch {
      // might still be JSON-like
    }
  }

  if (
    /^<(!DOCTYPE|html|head|body|div|span|p|a|script|style|link|meta|section|header|footer|main|nav|table|form|ul|ol|li|h[1-6])/i.test(
      trimmed
    )
  )
    return 'html'
  if (/<\/?[a-z][a-z0-9]*[\s>]/i.test(trimmed) && /<\/[a-z]/i.test(trimmed))
    return 'html'

  if (/^<\?xml/i.test(trimmed)) return 'xml'

  if (
    /^FROM\s+\S+/m.test(trimmed) &&
    /^(RUN|CMD|COPY|ADD|ENV|EXPOSE|WORKDIR|ENTRYPOINT)\s/m.test(trimmed)
  )
    return 'dockerfile'

  if (/^[a-zA-Z_][a-zA-Z0-9_]*:\s/m.test(trimmed) && /^\s*-\s/m.test(trimmed))
    return 'yaml'
  if (/^---\s*$/m.test(trimmed)) return 'yaml'

  if (
    /^(SELECT|INSERT|UPDATE|DELETE|CREATE|ALTER|DROP|WITH|EXPLAIN)\s/im.test(
      trimmed
    )
  )
    return 'sql'

  if (
    /^#{1,6}\s/m.test(trimmed) &&
    (/\[.*\]\(.*\)/.test(trimmed) ||
      /^```/m.test(trimmed) ||
      /^\*\*/.test(trimmed))
  )
    return 'markdown'

  if (
    /^(type|query|mutation|subscription|fragment|schema|input|enum|interface|union)\s/m.test(
      trimmed
    ) &&
    /\{[\s\S]*\}/.test(trimmed)
  )
    return 'graphql'

  if (/^#!\/bin\/(bash|sh|zsh)/m.test(trimmed)) return 'shell'
  if (
    /^(export|alias|source|echo|curl|wget|chmod|sudo|apt|brew|npm|yarn|pnpm|pip)\s/m.test(
      trimmed
    )
  )
    return 'shell'

  if (/^\s*(@import|@media|@keyframes|@font-face|:root)\s/m.test(trimmed))
    return 'css'
  if (/^\s*[.#][a-zA-Z][\w-]*\s*\{/m.test(trimmed)) return 'css'
  if (
    /^\s*\$[a-zA-Z]/.test(trimmed) ||
    /^\s*@mixin\s/m.test(trimmed) ||
    /^\s*@include\s/m.test(trimmed)
  )
    return 'scss'

  if (
    /^(use\s+std::|fn\s+main|pub\s+(fn|struct|enum|mod|trait)|impl\s|let\s+mut\s|#\[derive)/m.test(
      trimmed
    )
  )
    return 'rust'

  if (/^package\s+\w+/m.test(trimmed) && /^func\s/m.test(trimmed)) return 'go'
  if (/^import\s+"/.test(trimmed) && /^func\s/m.test(trimmed)) return 'go'

  if (
    /^(def |class |import |from .+ import |if __name__|print\(|#.*coding)/m.test(
      trimmed
    )
  )
    return 'python'
  if (/^\s*(elif |except |finally:)/m.test(trimmed)) return 'python'

  if (/^(package\s+[a-z]|import\s+java\.|public\s+class\s)/m.test(trimmed))
    return 'java'

  if (
    /^(fun\s|val\s|var\s|data\s+class|sealed\s+class|object\s)/m.test(
      trimmed
    ) &&
    /:\s*(Int|String|Boolean|List|Map)/m.test(trimmed)
  )
    return 'kotlin'

  if (
    /^(import\s+Foundation|import\s+UIKit|func\s|let\s|var\s|struct\s|class\s|protocol\s)/m.test(
      trimmed
    ) &&
    /->\s/.test(trimmed)
  )
    return 'swift'

  if (
    /^(using\s+System|namespace\s|public\s+class|private\s|protected\s)/m.test(
      trimmed
    ) &&
    /;\s*$/.test(trimmed)
  )
    return 'csharp'

  if (/^#include\s+[<"]/.test(trimmed)) return 'cpp'
  if (
    /^(std::|cout|cin|endl|namespace\s|template\s*<|class\s+\w+\s*\{)/m.test(
      trimmed
    )
  )
    return 'cpp'

  if (/^<\?php/m.test(trimmed) || /^\$[a-zA-Z_]/.test(trimmed)) return 'php'

  if (/^(interface\s+\w+|type\s+\w+\s*=|enum\s+\w+)/m.test(trimmed))
    return 'typescript'
  if (
    /(:\s*(string|number|boolean|void|any|never|unknown)([\[\]|,\s]|\s*[;)={]))/m.test(
      trimmed
    )
  )
    return 'typescript'
  if (/^import\s.*from\s+['"]/.test(trimmed) && /<[A-Z]\w*>/.test(trimmed))
    return 'typescript'

  if (
    /^(const|let|var|function|import|export|class|async|await|=>)\s/m.test(
      trimmed
    )
  )
    return 'javascript'
  if (/^(module\.exports|require\()/.test(trimmed)) return 'javascript'

  if (/^[a-zA-Z_][a-zA-Z0-9_]*:\s/m.test(trimmed) && !/[{};]/.test(trimmed))
    return 'yaml'

  return null
}

interface DiffStats {
  additions: number
  deletions: number
  unchanged: number
  approximate: boolean
}

function DiffToast({
  message,
  type,
  onClose,
}: {
  message: string
  type: 'success' | 'error'
  onClose: () => void
}) {
  useEffect(() => {
    const timer = setTimeout(onClose, 3000)
    return () => clearTimeout(timer)
  }, [onClose])

  return (
    <div
      role='status'
      className={cn(
        'fixed top-4 right-4 z-[200] flex items-center gap-3 rounded-[10px] border px-4 py-3 shadow-xl animate-in slide-in-from-top-4 fade-in duration-300',
        'border-[var(--jr-border)] bg-[var(--jr-surface)] text-[var(--jr-text)]'
      )}
    >
      {type === 'success' ? (
        <CheckCircle2 className='h-5 w-5 shrink-0 text-[var(--jr-accent)]' />
      ) : (
        <AlertCircle className='h-5 w-5 shrink-0 text-[var(--jr-danger)]' />
      )}
      <p className='text-sm font-medium'>{message}</p>
      <button
        type='button'
        onClick={onClose}
        className='ml-2 rounded-md p-1 text-[var(--jr-muted)] transition-colors hover:text-[var(--jr-text)]'
        aria-label='Dismiss'
      >
        <X size={16} />
      </button>
    </div>
  )
}

const LANG_LABEL: Record<string, string> = {
  plaintext: 'Text',
  json: 'JSON',
  javascript: 'JS',
  typescript: 'TS',
  html: 'HTML',
  css: 'CSS',
  scss: 'SCSS',
  markdown: 'MD',
  yaml: 'YAML',
  xml: 'XML',
  python: 'Python',
  sql: 'SQL',
  shell: 'Shell',
  go: 'Go',
  rust: 'Rust',
  java: 'Java',
  graphql: 'GraphQL',
  dockerfile: 'Docker',
}

type ViewMode = 'side' | 'inline'

const COMPARISON_OPTIONS = [
  { key: 'text', label: 'Text' },
  { key: 'json', label: 'JSON structure' },
  { key: 'csv', label: 'CSV cells' },
] as const

const LANGUAGE_OPTIONS = [
  { key: 'auto', label: 'Auto' },
  { key: 'plaintext', label: 'Plain text' },
  { key: 'json', label: 'JSON' },
  { key: 'javascript', label: 'JavaScript' },
  { key: 'typescript', label: 'TypeScript' },
  { key: 'html', label: 'HTML' },
  { key: 'xml', label: 'XML' },
  { key: 'sql', label: 'SQL' },
  { key: 'markdown', label: 'Markdown' },
  { key: 'python', label: 'Python' },
  { key: 'css', label: 'CSS' },
  { key: 'yaml', label: 'YAML' },
] as const

function DiffSelect<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: T
  options: readonly { key: T; label: string }[]
  onChange: (value: T) => void
}) {
  return (
    <div className='flex items-center gap-1.5'>
      <span>{label === 'Comparison mode' ? 'Compare' : 'Language'}</span>
      <DropdownMenu
        align='start'
        menuClassName='max-h-[min(60vh,420px)] overflow-y-auto'
        items={options.map((option) => ({
          key: option.key,
          label: option.label,
          checked: value === option.key,
          icon:
            value === option.key ? (
              <Check size={14} />
            ) : (
              <span className='w-3.5' />
            ),
          onSelect: () => onChange(option.key),
        }))}
        renderTrigger={(props) => (
          <Button
            {...props}
            variant='secondary'
            className='h-8 min-w-[100px] justify-between rounded-lg px-2.5 text-xs'
            aria-label={`${label}: ${options.find((option) => option.key === value)?.label ?? value}`}
          >
            {options.find((option) => option.key === value)?.label ?? value}
            <ChevronDown size={12} aria-hidden='true' />
          </Button>
        )}
      />
    </div>
  )
}

export default function DiffChecker() {
  const { theme } = useTheme()

  const originalRef = useRef('')
  const modifiedRef = useRef('')
  const languageRef = useRef('plaintext')
  const detectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const statsReqIdRef = useRef(0)

  const [viewMode, setViewMode] = useState<ViewMode>('side')
  const [comparisonMode, setComparisonMode] = useState<'text' | 'json' | 'csv'>(
    'text'
  )
  const [structured, setStructured] = useState<StructuredChange[] | null>(null)
  const [structuredError, setStructuredError] = useState<string | null>(null)
  const [language, setLanguage] = useState('auto')
  const [ignoreWhitespace, setIgnoreWhitespace] = useState(false)
  const [showWhitespace, setShowWhitespace] = useState(false)
  const [wordWrap, setWordWrap] = useState(false)
  const [mobileOptionsOpen, setMobileOptionsOpen] = useState(false)
  const [mobilePane, setMobilePane] = useState<'original' | 'modified'>(
    'original'
  )
  const [searchPane, setSearchPane] = useState<'original' | 'modified'>(
    'original'
  )
  const activeSearchPaneRef = useRef<'original' | 'modified'>('original')
  const {
    attach: attachSearchEditor,
    text: searchText,
    onHighlights: searchHighlights,
  } = useMonacoFileSearch()
  const [names, setNames] = useState({
    original: 'Original',
    modified: 'Modified',
  })
  const [lineEndings, setLineEndings] = useState<{
    original?: string
    modified?: string
  }>({})
  const [dirty, setDirty] = useState(false)
  const [textDifferent, setTextDifferent] = useState(false)
  const [revision, setRevision] = useState(0)
  const dirtyRef = useRef(false)
  const programmaticRef = useRef(false)
  const uploadSideRef = useRef<'original' | 'modified'>('original')
  const fileInputRef = useRef<HTMLInputElement>(null)
  const editorScrollRef = useRef<HTMLDivElement>(null)
  const [hasContent, setHasContent] = useState(false)
  const [detectedLanguage, setDetectedLanguage] = useState('plaintext')
  const [stats, setStats] = useState<DiffStats>({
    additions: 0,
    deletions: 0,
    unchanged: 0,
    approximate: false,
  })
  const [statsPending, setStatsPending] = useState(false)

  const [isSaving, setIsSaving] = useState(false)
  const [currentDiffId, setCurrentDiffId] = useState<number | null>(null)
  const [showSavedModal, setShowSavedModal] = useState(false)
  const [confirmation, setConfirmation] = useState<{
    title: string
    description: string
    confirmLabel: string
    action: () => void
  } | null>(null)
  const [saveName, setSaveName] = useState<string | null>(null)
  const [toast, setToast] = useState<{
    message: string
    type: 'success' | 'error'
  } | null>(null)

  const monacoRef = useRef<any>(null)
  const diffEditorRef = useRef<any>(null)
  const statsTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const workerRef = useRef<Worker | null>(null)

  useEffect(() => {
    workerRef.current = new Worker(new URL('./diff-worker.ts', import.meta.url))
    workerRef.current.onmessage = (e: MessageEvent<DiffStatsResult>) => {
      const data = e.data
      if (data.id !== statsReqIdRef.current) return
      setStatsPending(false)
      setStats({
        additions: data.additions,
        deletions: data.deletions,
        unchanged: data.unchanged,
        approximate: data.approximate,
      })
    }
    workerRef.current.onerror = () => {
      setStatsPending(false)
      setStats((previous) => ({ ...previous, approximate: true }))
    }

    return () => {
      workerRef.current?.terminate()
      workerRef.current = null
      if (statsTimerRef.current) clearTimeout(statsTimerRef.current)
      if (detectTimerRef.current) clearTimeout(detectTimerRef.current)
    }
  }, [])

  const monacoTheme = theme === 'dark' ? 'rock-dark' : 'rock-light'

  const handleBeforeMount: BeforeMount = useCallback((monaco) => {
    monaco.editor.defineTheme('rock-dark', {
      base: 'vs-dark',
      inherit: true,
      rules: [],
      colors: {
        'editor.background': '#09090b',
        'editor.lineHighlightBackground': '#18181b',
      },
    })
    monaco.editor.defineTheme('rock-light', {
      base: 'vs',
      inherit: true,
      rules: [],
      colors: {
        'editor.background': '#ffffff',
        'editor.lineHighlightBackground': '#f8fafc',
      },
    })

    monaco.languages.json?.jsonDefaults?.setDiagnosticsOptions?.({
      validate: false,
      allowComments: true,
      trailingCommas: 'ignore',
    })
    monaco.languages.typescript?.typescriptDefaults?.setDiagnosticsOptions?.({
      noSemanticValidation: true,
      noSyntaxValidation: true,
    })
    monaco.languages.typescript?.javascriptDefaults?.setDiagnosticsOptions?.({
      noSemanticValidation: true,
      noSyntaxValidation: true,
    })
    monaco.languages.css?.cssDefaults?.setDiagnosticsOptions?.({
      validate: false,
    })
  }, [])

  useEffect(() => {
    if (monacoRef.current) {
      monacoRef.current.editor.setTheme(monacoTheme)
    }
  }, [monacoTheme])

  const applyLanguage = useCallback((lang: string) => {
    if (!diffEditorRef.current || !monacoRef.current) return
    const monaco = monacoRef.current
    const origModel = diffEditorRef.current.getOriginalEditor().getModel()
    const modModel = diffEditorRef.current.getModifiedEditor().getModel()
    if (origModel) monaco.editor.setModelLanguage(origModel, lang)
    if (modModel) monaco.editor.setModelLanguage(modModel, lang)
  }, [])

  const autoDetectLanguage = useCallback(
    (orig: string, mod: string) => {
      if (detectTimerRef.current) clearTimeout(detectTimerRef.current)
      detectTimerRef.current = setTimeout(() => {
        const sample = orig.length >= mod.length ? orig : mod
        const detected =
          language === 'auto'
            ? sample.length > 200_000
              ? 'plaintext'
              : detectLanguage(sample) || 'plaintext'
            : language
        if (detected !== languageRef.current) {
          languageRef.current = detected
          setDetectedLanguage(detected)
          applyLanguage(detected)
        } else {
          setDetectedLanguage(detected)
        }
      }, 300)
    },
    [applyLanguage, language]
  )

  const recomputeStats = useCallback(
    (orig: string, mod: string) => {
      if (statsTimerRef.current) clearTimeout(statsTimerRef.current)
      const id = ++statsReqIdRef.current
      setStatsPending(true)
      setStructured(null)
      setStructuredError(null)
      setRevision((n) => n + 1)
      setHasContent(orig.length > 0 || mod.length > 0)
      setTextDifferent(orig !== mod)
      const charCount = orig.length + mod.length
      const delay = charCount > 200_000 ? 500 : charCount > 50_000 ? 300 : 150
      statsTimerRef.current = setTimeout(() => {
        setHasContent(orig.length > 0 || mod.length > 0)
        setTextDifferent(orig !== mod)
        if (workerRef.current)
          workerRef.current.postMessage({ id, original: orig, modified: mod })
        else {
          setStatsPending(false)
          setStats((previous) => ({ ...previous, approximate: true }))
        }
      }, delay)
      autoDetectLanguage(orig, mod)
    },
    [autoDetectLanguage]
  )

  const handleDiffEditorMount = useCallback(
    (editor: any, monaco: any) => {
      diffEditorRef.current = editor
      monacoRef.current = monaco

      const origModel = editor.getOriginalEditor().getModel()
      const modModel = editor.getModifiedEditor().getModel()
      if (origModel)
        monaco.editor.setModelLanguage(origModel, languageRef.current)
      if (modModel)
        monaco.editor.setModelLanguage(modModel, languageRef.current)

      monaco.editor.setTheme(monacoTheme)

      const origEditor = editor.getOriginalEditor()
      const modEditor = editor.getModifiedEditor()
      const attachSearch = (side: 'original' | 'modified') => {
        activeSearchPaneRef.current = side
        setSearchPane(side)
        attachSearchEditor(side === 'original' ? origEditor : modEditor)
      }
      attachSearch(activeSearchPaneRef.current)
      origEditor.onDidFocusEditorText(() => {
        if (activeSearchPaneRef.current !== 'original') attachSearch('original')
      })
      modEditor.onDidFocusEditorText(() => {
        if (activeSearchPaneRef.current !== 'modified') attachSearch('modified')
      })
      origEditor.updateOptions({ ariaLabel: 'Original text' })
      modEditor.updateOptions({ ariaLabel: 'Modified text' })

      origEditor.onDidChangeModelContent(() => {
        const val = origEditor.getValue()
        originalRef.current = val
        if (!programmaticRef.current) {
          dirtyRef.current = true
          setDirty(true)
          setLineEndings((prev) => ({ ...prev, original: undefined }))
        }
        recomputeStats(val, modifiedRef.current)
      })

      modEditor.onDidChangeModelContent(() => {
        const val = modEditor.getValue()
        modifiedRef.current = val
        if (!programmaticRef.current) {
          dirtyRef.current = true
          setDirty(true)
          setLineEndings((prev) => ({ ...prev, modified: undefined }))
        }
        recomputeStats(originalRef.current, val)
      })
    },
    [monacoTheme, recomputeStats, attachSearchEditor]
  )

  const handleClear = useCallback(() => {
    const editor = diffEditorRef.current
    programmaticRef.current = true
    if (editor) {
      replaceEditorText(editor.getOriginalEditor(), '')
      replaceEditorText(editor.getModifiedEditor(), '')
    }
    originalRef.current = ''
    modifiedRef.current = ''
    programmaticRef.current = false
    if (statsTimerRef.current) clearTimeout(statsTimerRef.current)
    statsReqIdRef.current++
    setStatsPending(false)
    setHasContent(false)
    setStats({ additions: 0, deletions: 0, unchanged: 0, approximate: false })
    setCurrentDiffId(null)
    dirtyRef.current = false
    setDirty(false)
    setTextDifferent(false)
    setNames({ original: 'Original', modified: 'Modified' })
    setLineEndings({})
    setStructured(null)
    languageRef.current = 'plaintext'
    setDetectedLanguage('plaintext')
    applyLanguage('plaintext')
  }, [applyLanguage])

  const handleSwap = useCallback(() => {
    const editor = diffEditorRef.current
    if (!editor) return
    const origVal = editor.getOriginalEditor().getValue()
    const modVal = editor.getModifiedEditor().getValue()
    const priorEndings = lineEndings
    replaceEditorText(editor.getOriginalEditor(), modVal)
    replaceEditorText(editor.getModifiedEditor(), origVal)
    originalRef.current = editor.getOriginalEditor().getValue()
    modifiedRef.current = editor.getModifiedEditor().getValue()
    setNames((prev) => ({ original: prev.modified, modified: prev.original }))
    setLineEndings({
      original: priorEndings.modified,
      modified: priorEndings.original,
    })
    recomputeStats(originalRef.current, modifiedRef.current)
  }, [recomputeStats, lineEndings])

  const handleFormatBoth = useCallback(() => {
    const editor = diffEditorRef.current
    if (!editor) return

    const origVal = editor.getOriginalEditor().getValue()
    const modVal = editor.getModifiedEditor().getValue()
    let left: ReturnType<typeof formatJsonPairLosslessly>[0]
    let right: ReturnType<typeof formatJsonPairLosslessly>[1]
    try {
      try {
        formatJsonPairLosslessly(origVal, origVal, 2)
      } catch (error) {
        throw new Error(`Original: ${(error as Error).message}`)
      }
      try {
        formatJsonPairLosslessly(modVal, modVal, 2)
      } catch (error) {
        throw new Error(`Modified: ${(error as Error).message}`)
      }
      ;[left, right] = formatJsonPairLosslessly(origVal, modVal, 2)
    } catch (error) {
      setToast({
        message:
          error instanceof Error
            ? `Nothing changed: ${error.message}`
            : 'Nothing changed: both panes must contain valid JSON.',
        type: 'error',
      })
      return
    }

    replaceEditorText(editor.getOriginalEditor(), left.formatted)
    replaceEditorText(editor.getModifiedEditor(), right.formatted)

    languageRef.current = 'json'
    setDetectedLanguage('json')
    applyLanguage('json')

    const nextOrig = editor.getOriginalEditor().getValue()
    const nextMod = editor.getModifiedEditor().getValue()
    originalRef.current = nextOrig
    modifiedRef.current = nextMod
    recomputeStats(nextOrig, nextMod)

    setToast({
      message:
        [...left.warnings, ...right.warnings][0] ||
        'Both panes formatted without changing JSON tokens.',
      type: 'success',
    })
  }, [applyLanguage, recomputeStats])

  const handleSave = useCallback(
    async (requestedName?: string) => {
      const orig = originalRef.current
      const mod = modifiedRef.current

      if (!orig.length && !mod.length) {
        setToast({
          message: 'Nothing to save — both panes are empty.',
          type: 'error',
        })
        return
      }

      if (!currentDiffId && requestedName === undefined) {
        setSaveName(
          `Diff — ${new Date().toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}`
        )
        return
      }

      setIsSaving(true)
      try {
        const now = Date.now()
        const name = `Diff — ${new Date(now).toLocaleString('en-US', {
          month: 'short',
          day: 'numeric',
          hour: 'numeric',
          minute: '2-digit',
        })}`

        if (currentDiffId) {
          await updateDiff(currentDiffId, {
            original: orig,
            modified: mod,
          })
          setToast({ message: 'Comparison updated.', type: 'success' })
        } else {
          const id = await saveDiff({
            name: requestedName?.trim() || name,
            original: orig,
            modified: mod,
            createdAt: now,
            updatedAt: now,
          })
          setCurrentDiffId(id)
          setToast({ message: 'Comparison saved locally.', type: 'success' })
        }
        const changedDuringSave =
          originalRef.current !== orig || modifiedRef.current !== mod
        dirtyRef.current = changedDuringSave
        setDirty(changedDuringSave)
      } catch (e) {
        console.error('Save failed:', e)
        setToast({
          message:
            'Could not save on this device. Check browser storage and try again.',
          type: 'error',
        })
      } finally {
        setIsSaving(false)
      }
    },
    [currentDiffId]
  )

  const handleLoadDiff = useCallback(
    (diff: DiffRecord) => {
      const editor = diffEditorRef.current
      programmaticRef.current = true
      if (editor) {
        replaceEditorText(editor.getOriginalEditor(), diff.original)
        replaceEditorText(editor.getModifiedEditor(), diff.modified)
      }
      originalRef.current =
        editor?.getOriginalEditor().getValue() ?? diff.original
      modifiedRef.current =
        editor?.getModifiedEditor().getValue() ?? diff.modified
      programmaticRef.current = false
      dirtyRef.current = false
      setDirty(false)
      setNames({ original: 'Original', modified: 'Modified' })
      setLineEndings({})
      setHasContent(diff.original.length > 0 || diff.modified.length > 0)
      setCurrentDiffId(diff.id ?? null)
      recomputeStats(originalRef.current, modifiedRef.current)
      return true
    },
    [recomputeStats]
  )

  const editorOptions = {
    minimap: { enabled: false },
    fontSize: 13,
    lineNumbers: 'on' as const,
    scrollBeyondLastLine: false,
    automaticLayout: true,
    fontFamily: 'Geist Mono, monospace',
    padding: { top: 16, bottom: 16 },
    scrollbar: {
      vertical: 'visible' as const,
      horizontal: 'auto' as const,
      useShadows: false,
      verticalScrollbarSize: 10,
      horizontalScrollbarSize: 10,
    },
    hover: { enabled: false },
    wordWrap: wordWrap ? ('on' as const) : ('off' as const),
  }

  useEffect(() => {
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (!dirtyRef.current) return
      event.preventDefault()
      event.returnValue = ''
    }
    const onLinkClick = (event: MouseEvent) => {
      if (
        !dirtyRef.current ||
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      )
        return
      const anchor = (event.target as Element | null)?.closest(
        'a[href]'
      ) as HTMLAnchorElement | null
      if (
        !anchor ||
        anchor.target === '_blank' ||
        anchor.origin !== location.origin ||
        anchor.pathname === location.pathname
      )
        return
      event.preventDefault()
      event.stopPropagation()
      const destination = anchor.href
      setConfirmation({
        title: 'Leave this comparison?',
        description: 'Your unsaved comparison changes will be discarded.',
        confirmLabel: 'Leave',
        action: () => {
          dirtyRef.current = false
          window.location.assign(destination)
        },
      })
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    document.addEventListener('click', onLinkClick, true)
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload)
      document.removeEventListener('click', onLinkClick, true)
    }
  }, [])

  useEffect(() => {
    if (comparisonMode === 'text') return
    const timer = setTimeout(() => {
      try {
        if (originalRef.current.length + modifiedRef.current.length > 1_000_000)
          throw new Error(
            'Structured comparison is limited to 1 million characters. Use text mode for larger inputs.'
          )
        const changes =
          comparisonMode === 'json'
            ? compareJsonStructure(originalRef.current, modifiedRef.current)
            : compareCsv(originalRef.current, modifiedRef.current)
        setStructured(changes)
        setStructuredError(null)
      } catch (error) {
        setStructured(null)
        setStructuredError(
          error instanceof Error ? error.message : 'Comparison failed'
        )
      }
    }, 250)
    return () => clearTimeout(timer)
  }, [comparisonMode, revision])

  useEffect(() => {
    autoDetectLanguage(originalRef.current, modifiedRef.current)
  }, [language, autoDetectLanguage])

  const getPane = (side: 'original' | 'modified') =>
    side === 'original'
      ? diffEditorRef.current?.getOriginalEditor()
      : diffEditorRef.current?.getModifiedEditor()

  const importFile = async (file: File, side: 'original' | 'modified') => {
    if (file.size > 5 * 1024 * 1024) {
      setToast({
        message: 'File is larger than 5 MB. Choose a smaller text file.',
        type: 'error',
      })
      return
    }
    try {
      const value = new TextDecoder('utf-8', { fatal: true }).decode(
        await file.arrayBuffer()
      )
      if (value.includes('\u0000'))
        throw new Error('Only text files are supported.')
      const pane = getPane(side)
      if (!pane) throw new Error('Editor is still loading. Try again.')
      const applyImport = () => {
        replaceEditorText(pane, value)
        const crlf = (value.match(/\r\n/g) || []).length
        const lf = (value.match(/(?<!\r)\n/g) || []).length
        const cr = (value.match(/\r(?!\n)/g) || []).length
        const ending =
          [crlf && 'CRLF', lf && 'LF', cr && 'CR']
            .filter(Boolean)
            .join(' + ') || 'No line endings'
        setLineEndings((prev) => ({
          ...prev,
          [side]: `${ending}${/[\r\n]$/.test(value) ? ', final newline' : ', no final newline'}`,
        }))
        setNames((prev) => ({ ...prev, [side]: file.name }))
        setToast({
          message:
            'File imported. The editor may normalize mixed line endings; original line-ending details are shown above.',
          type: 'success',
        })
      }
      if (pane.getValue())
        setConfirmation({
          title: `Replace ${side} text?`,
          description:
            'The current text in this pane will be replaced by the imported file.',
          confirmLabel: 'Replace',
          action: applyImport,
        })
      else applyImport()
    } catch (error) {
      setToast({
        message:
          error instanceof TypeError
            ? 'The file is not valid UTF-8 text.'
            : error instanceof Error
              ? error.message
              : 'Could not read file.',
        type: 'error',
      })
    }
  }

  const copyPane = async (side: 'original' | 'modified') => {
    try {
      await navigator.clipboard.writeText(getPane(side)?.getValue() ?? '')
      setToast({
        message: `${side === 'original' ? 'Original' : 'Modified'} copied.`,
        type: 'success',
      })
    } catch {
      setToast({
        message: 'Clipboard access failed. Allow access or download the text.',
        type: 'error',
      })
    }
  }

  const downloadPane = (side: 'original' | 'modified') => {
    const value = getPane(side)?.getValue() ?? ''
    const url = URL.createObjectURL(
      new Blob([value], { type: 'text/plain;charset=utf-8' })
    )
    const link = document.createElement('a')
    link.href = url
    link.download =
      names[side] === (side === 'original' ? 'Original' : 'Modified')
        ? `${side}.txt`
        : names[side]
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const hasChanges = textDifferent
  const finalNewlineDiffers =
    originalRef.current.endsWith('\n') !== modifiedRef.current.endsWith('\n')
  const langLabel =
    LANG_LABEL[detectedLanguage] ?? detectedLanguage.toUpperCase()

  const StatsBadges = ({ compact = false }: { compact?: boolean }) => (
    <div
      className={cn(
        'flex items-center gap-1.5',
        compact ? 'justify-center' : ''
      )}
      title={
        stats.approximate
          ? 'Approximate line counts (very large / divergent files)'
          : 'Line-level change counts'
      }
    >
      {statsPending ? (
        <span className='text-xs text-[var(--jr-muted)]'>
          Calculating line counts…
        </span>
      ) : stats.approximate || ignoreWhitespace || finalNewlineDiffers ? (
        <span className='text-xs text-amber-700 dark:text-amber-300'>
          Line counts unavailable
          {ignoreWhitespace
            ? ' with ignore whitespace'
            : finalNewlineDiffers
              ? ' when the final newline differs'
              : ' for this large comparison'}
        </span>
      ) : (
        <>
          <span
            className={cn(
              'inline-flex items-center gap-1 rounded-lg font-semibold text-[var(--jr-accent-hover)] bg-[var(--jr-accent-soft)]',
              compact ? 'px-2 py-0.5 text-[11px]' : 'px-2 py-1 text-xs'
            )}
          >
            <Plus size={compact ? 10 : 12} />
            {stats.additions}
          </span>
          <span
            className={cn(
              'inline-flex items-center gap-1 rounded-lg font-semibold text-[var(--jr-danger)] bg-[var(--jr-danger-soft)]',
              compact ? 'px-2 py-0.5 text-[11px]' : 'px-2 py-1 text-xs'
            )}
          >
            <Minus size={compact ? 10 : 12} />
            {stats.deletions}
          </span>
          <span
            className={cn(
              'inline-flex items-center gap-1 rounded-lg font-semibold text-[var(--jr-text-2)] bg-[var(--jr-hover)]',
              compact ? 'px-2 py-0.5 text-[11px]' : 'px-2 py-1 text-xs'
            )}
          >
            <Equal size={compact ? 10 : 12} />
            {stats.unchanged}
          </span>
        </>
      )}
    </div>
  )

  return (
    <div
      data-testid='diff-checker'
      className='flex h-dvh min-h-0 flex-col overflow-y-auto bg-[var(--jr-bg)] text-[14px] text-[var(--jr-text)] sm:overflow-hidden'
    >
      <DiffHeader
        isSaving={isSaving}
        onNavigate={(href) => {
          const navigate = () => {
            dirtyRef.current = false
            window.location.assign(href)
          }
          if (dirtyRef.current)
            setConfirmation({
              title: 'Leave this comparison?',
              description: 'Your unsaved comparison changes will be discarded.',
              confirmLabel: 'Leave',
              action: navigate,
            })
          else navigate()
        }}
      />

      <div className='shrink-0 border-b border-[var(--jr-border)] bg-[var(--jr-surface)]'>
        <div className='flex items-center justify-between gap-3 overflow-x-auto px-4 py-2.5 lg:px-7'>
          <div className='flex shrink-0 items-center gap-1.5'>
            <Button
              size='sm'
              variant='primary'
              onClick={() => void handleSave()}
              disabled={isSaving || !hasContent}
              title={
                currentDiffId
                  ? 'Update saved comparison'
                  : 'Save comparison to browser'
              }
              id='btn-save'
              aria-label={
                currentDiffId
                  ? 'Update comparison saved on this device'
                  : 'Save comparison on this device'
              }
            >
              <Save size={15} />
              <span className='hidden sm:inline'>
                {currentDiffId ? 'Update local' : 'Save on device'}
              </span>
            </Button>

            <Button
              size='sm'
              variant='secondary'
              onClick={() => setShowSavedModal(true)}
              title='Load saved comparison'
              id='btn-load'
              aria-label='Open comparisons saved on this device'
            >
              <FolderOpen size={15} />
              <span className='hidden sm:inline'>Load</span>
            </Button>

            <div className='mx-1 hidden h-5 w-px bg-[var(--jr-border)] sm:block' />

            <Button
              size='sm'
              variant='ghost'
              onClick={handleSwap}
              disabled={!hasContent}
              title='Swap left ↔ right'
              id='btn-swap'
              aria-label='Swap original and modified'
            >
              <ArrowRightLeft size={15} />
              <span className='hidden lg:inline'>Swap</span>
            </Button>

            <Button
              size='sm'
              variant='ghost'
              onClick={handleFormatBoth}
              disabled={!hasContent}
              title='Format both panes as JSON'
              id='btn-format'
              aria-label='Format both panes as JSON'
            >
              <Braces size={15} />
              <span className='hidden lg:inline'>Format</span>
            </Button>

            <Button
              size='sm'
              variant='ghost'
              onClick={() =>
                dirtyRef.current
                  ? setConfirmation({
                      title: 'Clear comparison?',
                      description:
                        'Your unsaved comparison changes will be discarded.',
                      confirmLabel: 'Clear',
                      action: handleClear,
                    })
                  : handleClear()
              }
              disabled={!hasContent}
              title='Clear both editors'
              id='btn-clear'
              aria-label='Clear both panes'
            >
              <Eraser size={15} />
              <span className='hidden lg:inline'>Clear</span>
            </Button>
            <FileSearch
              text={searchText}
              onHighlights={searchHighlights}
              contextLabel={searchPane === 'original' ? 'Original' : 'Modified'}
            />
          </div>

          <div className='flex shrink-0 items-center gap-2'>
            {hasContent && detectedLanguage !== 'plaintext' && (
              <Pill tone='accent' className='hidden sm:inline-flex normal-case'>
                {langLabel}
              </Pill>
            )}

            {hasChanges && (
              <div className='mr-1 hidden sm:block'>
                <StatsBadges />
              </div>
            )}

            <SegmentedControl
              ariaLabel='Diff view mode'
              value={viewMode}
              onChange={setViewMode}
              options={[
                {
                  value: 'side',
                  label: 'Side by Side',
                  testId: 'diff-view-side',
                },
                {
                  value: 'inline',
                  label: 'Inline',
                  testId: 'diff-view-inline',
                },
              ]}
            />
          </div>
        </div>
      </div>

      <div className='flex shrink-0 flex-wrap items-center gap-x-3 gap-y-2 border-b border-[var(--jr-border)] bg-[var(--jr-surface)] px-3 py-2 text-xs lg:px-7'>
        <DiffSelect
          label='Comparison mode'
          value={comparisonMode}
          options={COMPARISON_OPTIONS}
          onChange={(value) => {
            setStructured(null)
            setStructuredError(null)
            setComparisonMode(value)
          }}
        />
        <DiffSelect
          label='Syntax language'
          value={language}
          options={LANGUAGE_OPTIONS}
          onChange={setLanguage}
        />
        <button
          type='button'
          aria-expanded={mobileOptionsOpen}
          aria-controls='diff-options'
          onClick={() => setMobileOptionsOpen((open) => !open)}
          className='rounded-md border border-[var(--jr-border)] px-2.5 py-1.5 font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jr-accent)] sm:hidden'
        >
          Options
        </button>
        <div
          id='diff-options'
          className={cn(
            'flex-wrap items-center gap-x-3 gap-y-2 sm:flex',
            mobileOptionsOpen ? 'flex w-full' : 'hidden'
          )}
        >
          <label className='flex items-center gap-1.5'>
            <Checkbox
              checked={ignoreWhitespace}
              onChange={(e) => setIgnoreWhitespace(e.target.checked)}
            />{' '}
            Ignore leading/trailing whitespace
          </label>
          <label className='flex items-center gap-1.5'>
            <Checkbox
              checked={showWhitespace}
              onChange={(e) => setShowWhitespace(e.target.checked)}
            />{' '}
            Show whitespace
          </label>
          <label className='flex items-center gap-1.5'>
            <Checkbox
              checked={wordWrap}
              onChange={(e) => setWordWrap(e.target.checked)}
            />{' '}
            Wrap lines
          </label>
        </div>
        <span role='status' className='text-[var(--jr-muted)]'>
          {dirty
            ? 'Unsaved changes'
            : currentDiffId
              ? 'Saved on this device'
              : 'Not saved'}
        </span>
      </div>

      <div className='grid shrink-0 grid-cols-2 gap-2 border-b border-[var(--jr-border)] bg-[var(--jr-surface)] px-4 py-1.5 lg:px-7'>
        {(['original', 'modified'] as const).map((side) => (
          <div
            key={side}
            className='flex min-w-0 items-center gap-1.5'
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault()
              const file = e.dataTransfer.files[0]
              if (file) void importFile(file, side)
            }}
          >
            <div className='min-w-0 flex-1'>
              <strong className='block truncate text-xs' title={names[side]}>
                {side === 'original' ? 'Original' : 'Modified'}
                {names[side] !== (side === 'original' ? 'Original' : 'Modified')
                  ? ` — ${names[side]}`
                  : ''}
              </strong>
              {lineEndings[side] && (
                <span className='block truncate text-[10px] text-[var(--jr-muted)]'>
                  {lineEndings[side]}
                </span>
              )}
            </div>
            <button
              type='button'
              aria-label={`Upload ${side} file`}
              title={`Upload ${side} file`}
              onClick={() => {
                uploadSideRef.current = side
                fileInputRef.current?.click()
              }}
              className='rounded p-1.5 hover:bg-[var(--jr-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jr-accent)]'
            >
              <Upload size={15} />
            </button>
            <button
              type='button'
              aria-label={`Copy ${side} text`}
              title={`Copy ${side} text`}
              onClick={() => void copyPane(side)}
              className='rounded p-1.5 hover:bg-[var(--jr-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jr-accent)]'
            >
              <Copy size={15} />
            </button>
            <button
              type='button'
              aria-label={`Download ${side} text`}
              title={`Download ${side} text`}
              onClick={() => downloadPane(side)}
              className='rounded p-1.5 hover:bg-[var(--jr-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jr-accent)]'
            >
              <Download size={15} />
            </button>
          </div>
        ))}
        <input
          ref={fileInputRef}
          type='file'
          className='hidden'
          aria-label='Choose text file'
          onChange={(e) => {
            const file = e.target.files?.[0]
            if (file) void importFile(file, uploadSideRef.current)
            e.target.value = ''
          }}
        />
      </div>

      <div className='flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--jr-border)] px-4 py-1 text-xs'>
        <span role='status'>
          {!hasContent
            ? 'Enter text to compare'
            : hasChanges
              ? 'Text differs'
              : lineEndings.original &&
                  lineEndings.modified &&
                  lineEndings.original !== lineEndings.modified
                ? 'Imported line endings differ; editor text matches after normalization'
                : 'Text matches in the editor'}
          . {hasContent && finalNewlineDiffers && 'Final newline differs. '}
          {lineEndings.original &&
            lineEndings.modified &&
            lineEndings.original !== lineEndings.modified &&
            'Line-ending differences may not be highlighted. '}
          {ignoreWhitespace &&
            'The editor ignores leading and trailing whitespace; the status checks exact editor text.'}
        </span>
        <div className='flex gap-1'>
          <button
            type='button'
            aria-label='Previous change'
            title='Previous change'
            onClick={() => diffEditorRef.current?.goToDiff('previous')}
            className='rounded p-1 hover:bg-[var(--jr-hover)] focus-visible:ring-2 focus-visible:ring-[var(--jr-accent)]'
          >
            <ChevronUp size={15} />
          </button>
          <button
            type='button'
            aria-label='Next change'
            title='Next change'
            onClick={() => diffEditorRef.current?.goToDiff('next')}
            className='rounded p-1 hover:bg-[var(--jr-hover)] focus-visible:ring-2 focus-visible:ring-[var(--jr-accent)]'
          >
            <ChevronDown size={15} />
          </button>
        </div>
      </div>

      {comparisonMode !== 'text' && (
        <section
          aria-label='Structured comparison results'
          className='max-h-[min(18vh,120px)] shrink-0 overflow-auto border-b border-[var(--jr-border)] bg-[var(--jr-surface)] px-4 py-2 text-xs sm:max-h-40'
        >
          <p className='mb-1 text-[var(--jr-muted)]'>
            {comparisonMode === 'json'
              ? 'JSON compares values by path; object key order is ignored and arrays are matched by position. Duplicate keys and unsafe numbers require text mode.'
              : 'CSV fields are matched by row and column position, including the first row. Quoted fields are supported.'}
          </p>
          {structuredError ? (
            <p role='alert' className='text-red-600'>
              {structuredError}
            </p>
          ) : structured === null ? (
            <p role='status'>Comparing…</p>
          ) : structured.length === 0 ? (
            <p role='status'>No structural differences.</p>
          ) : (
            <>
              <p role='status'>
                {structured.length} differences
                {structured.length > 200 ? ' (first 200 shown)' : ''}
              </p>
              <ul>
                {structured.slice(0, 200).map((change, index) => (
                  <li
                    key={`${change.location}-${index}`}
                    className='break-all border-t border-[var(--jr-border)] py-1'
                  >
                    <strong>{change.location}</strong> · {change.kind}
                    {change.before !== undefined && (
                      <> · Before: {change.before}</>
                    )}
                    {change.after !== undefined && (
                      <> · After: {change.after}</>
                    )}
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      )}
      {originalRef.current.length + modifiedRef.current.length > 1_000_000 && (
        <p
          role='status'
          className='shrink-0 bg-amber-50 px-4 py-1 text-xs text-amber-900 dark:bg-amber-950 dark:text-amber-100'
        >
          Large comparison: rendering and navigation may take longer. Structured
          modes are limited to one million characters.
        </p>
      )}

      {viewMode === 'side' && (
        <div
          role='group'
          aria-label='Mobile editor pane'
          className='flex shrink-0 items-center justify-center gap-1 border-b border-[var(--jr-border)] bg-[var(--jr-surface)] px-2 py-1 sm:hidden'
        >
          {(['original', 'modified'] as const).map((side) => (
            <button
              key={side}
              type='button'
              aria-pressed={mobilePane === side}
              onClick={() => {
                setMobilePane(side)
                activeSearchPaneRef.current = side
                setSearchPane(side)
                const ed = diffEditorRef.current
                if (ed)
                  attachSearchEditor(
                    side === 'original'
                      ? ed.getOriginalEditor()
                      : ed.getModifiedEditor()
                  )
                editorScrollRef.current?.scrollTo({
                  left:
                    side === 'original'
                      ? 0
                      : editorScrollRef.current.scrollWidth,
                  behavior: 'smooth',
                })
              }}
              className={cn(
                'rounded-md px-3 py-1 text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jr-accent)]',
                mobilePane === side
                  ? 'bg-[var(--jr-accent)] text-white'
                  : 'text-[var(--jr-muted)] hover:bg-[var(--jr-hover)]'
              )}
            >
              {side === 'original' ? 'Original' : 'Modified'}
            </button>
          ))}
          <span className='ml-1 text-[10px] text-[var(--jr-muted)]'>
            Swipe or select a side
          </span>
        </div>
      )}
      <div
        ref={editorScrollRef}
        onScroll={(event) => {
          const el = event.currentTarget
          if (el.scrollWidth > el.clientWidth) {
            const side =
              el.scrollLeft > (el.scrollWidth - el.clientWidth) / 2
                ? 'modified'
                : 'original'
            setMobilePane(side)
            if (activeSearchPaneRef.current !== side) {
              activeSearchPaneRef.current = side
              setSearchPane(side)
              const ed = diffEditorRef.current
              if (ed)
                attachSearchEditor(
                  side === 'original'
                    ? ed.getOriginalEditor()
                    : ed.getModifiedEditor()
                )
            }
          }
        }}
        className='relative min-h-[220px] flex-1 overflow-x-auto diff-editor-container sm:min-h-0'
      >
        {!hasContent && (
          <div
            className='pointer-events-none absolute inset-0 z-10 hidden items-start justify-center pt-16 sm:flex'
            aria-hidden
          >
            <div className='flex max-w-md flex-col items-center gap-2 rounded-[14px] border border-dashed border-[var(--jr-border)] bg-[var(--jr-surface)]/90 px-6 py-5 text-center shadow-sm backdrop-blur-sm'>
              <span className='flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--jr-accent-soft)] text-[var(--jr-accent-hover)]'>
                <GitCompareArrows size={20} />
              </span>
              <p className='m-0 text-[15px] font-semibold text-[var(--jr-text)]'>
                Compare two versions
              </p>
              <p className='m-0 text-[13px] leading-relaxed text-[var(--jr-muted)]'>
                Paste original on the left and modified on the right. Language
                is detected automatically — use Format for JSON.
              </p>
            </div>
          </div>
        )}
        <div
          className={cn(
            'h-full w-full',
            viewMode === 'side' && 'max-sm:min-w-[640px]'
          )}
        >
          <DiffEditor
            height='100%'
            language='plaintext'
            original=''
            modified=''
            theme={monacoTheme}
            beforeMount={handleBeforeMount}
            onMount={handleDiffEditorMount}
            options={{
              ...editorOptions,
              readOnly: false,
              originalEditable: true,
              originalAriaLabel: 'Original text',
              modifiedAriaLabel: 'Modified text',
              renderSideBySide: viewMode === 'side',
              useInlineViewWhenSpaceIsLimited: false,
              enableSplitViewResizing: true,
              ignoreTrimWhitespace: ignoreWhitespace,
              renderWhitespace: showWhitespace ? 'all' : 'none',
              renderIndicators: true,
              renderMarginRevertIcon: false,
              diffWordWrap: wordWrap ? 'on' : 'off',
            }}
          />
        </div>
      </div>

      {hasChanges && (
        <div className='flex shrink-0 items-center justify-center gap-2 border-t border-[var(--jr-border)] bg-[var(--jr-surface)] px-4 py-1.5 sm:hidden'>
          <StatsBadges compact />
        </div>
      )}

      <SavedDiffsModal
        isOpen={showSavedModal}
        onClose={() => setShowSavedModal(false)}
        onLoad={(diff) => {
          if (!dirtyRef.current) return handleLoadDiff(diff)
          setShowSavedModal(false)
          setConfirmation({
            title: 'Open saved comparison?',
            description: 'Your unsaved comparison changes will be discarded.',
            confirmLabel: 'Open comparison',
            action: () => {
              handleLoadDiff(diff)
            },
          })
          return false
        }}
      />

      <ConfirmDialog
        open={confirmation !== null}
        title={confirmation?.title}
        description={confirmation?.description}
        confirmLabel={confirmation?.confirmLabel}
        variant='danger'
        onCancel={() => setConfirmation(null)}
        onConfirm={() => {
          const action = confirmation?.action
          setConfirmation(null)
          action?.()
        }}
      />
      <Dialog
        open={saveName !== null}
        onClose={() => setSaveName(null)}
        labelledBy='save-comparison-title'
      >
        <form
          onSubmit={(event) => {
            event.preventDefault()
            const name = saveName
            setSaveName(null)
            if (name !== null) void handleSave(name)
          }}
        >
          <DialogHeader
            id='save-comparison-title'
            title='Save comparison'
            description='Save this comparison on this device.'
          />
          <div className='px-5'>
            <label
              htmlFor='comparison-name'
              className='mb-1 block text-sm font-medium'
            >
              Name
            </label>
            <input
              id='comparison-name'
              value={saveName ?? ''}
              onChange={(event) => setSaveName(event.target.value)}
              className='w-full rounded-lg border border-[var(--jr-border)] bg-[var(--jr-bg)] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--jr-accent)]'
            />
          </div>
          <DialogFooter>
            <Button
              type='button'
              variant='secondary'
              onClick={() => setSaveName(null)}
            >
              Cancel
            </Button>
            <Button type='submit'>Save</Button>
          </DialogFooter>
        </form>
      </Dialog>

      {toast && (
        <DiffToast
          message={toast.message}
          type={toast.type}
          onClose={() => setToast(null)}
        />
      )}
    </div>
  )
}

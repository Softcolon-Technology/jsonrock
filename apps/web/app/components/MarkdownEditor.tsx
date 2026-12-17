'use client'

import React, { useState, useEffect, useMemo } from 'react'
import './ui/checkbox.css'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import remarkMath from 'remark-math'
import rehypeKatex from 'rehype-katex'
import rehypeRaw from 'rehype-raw'
import rehypeSlug from 'rehype-slug'
import rehypeSanitize, { defaultSchema } from 'rehype-sanitize'
import matter from 'gray-matter'
import { useDebounce } from '@/hooks/useDebounce'
import { cn } from '@/lib/utils'
import {
  UploadCloud,
  Download,
  List,
  X,
  Tag,
  Calendar,
  User,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react'
import { MermaidDiagram, preloadMermaid } from './editor/MermaidDiagram'
import { FencedCodeBlock } from './editor/FencedCodeBlock'
import { FileSearch, type SearchMatch } from './editor/file-search'
import './editor/file-search.css'
import {
  MarkdownFormatToolbar,
  toggleInlineWrap,
} from './editor/MarkdownFormatToolbar'

const SOURCE_COLLAPSED_STORAGE_KEY = 'jsonrock_markdown_source_collapsed'

function readSourceCollapsedPreference(): boolean {
  try {
    return localStorage.getItem(SOURCE_COLLAPSED_STORAGE_KEY) === '1'
  } catch {
    return false
  }
}

function writeSourceCollapsedPreference(collapsed: boolean) {
  try {
    localStorage.setItem(SOURCE_COLLAPSED_STORAGE_KEY, collapsed ? '1' : '0')
  } catch {
    // Ignore quota / private-mode failures — preference just won't persist.
  }
}

// ─── Front-Matter Banner ─────────────────────────────────────────────────────

const FrontMatterBanner = ({ data }: { data: Record<string, any> }) => {
  if (!data || Object.keys(data).length === 0) return null

  const { title, date, author, tags, ...rest } = data

  return (
    <div className='mb-6 p-4 rounded-xl border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50/60 dark:bg-emerald-950/20 shadow-sm'>
      {title && (
        <h1 className='text-2xl font-bold text-emerald-800 dark:text-emerald-300 mb-2'>
          {String(title)}
        </h1>
      )}
      <div className='flex flex-wrap gap-3 text-xs text-zinc-500 dark:text-zinc-400'>
        {author && (
          <span className='flex items-center gap-1'>
            <User className='w-3 h-3' />
            {String(author)}
          </span>
        )}
        {date && (
          <span className='flex items-center gap-1'>
            <Calendar className='w-3 h-3' />
            {String(date)}
          </span>
        )}
        {tags && (
          <span className='flex items-center gap-1 flex-wrap'>
            <Tag className='w-3 h-3 shrink-0' />
            {(Array.isArray(tags) ? tags : [tags]).map((t: any) => (
              <span
                key={t}
                className='px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-400 font-medium'
              >
                {String(t)}
              </span>
            ))}
          </span>
        )}
        {Object.entries(rest).map(([k, v]) => (
          <span key={k} className='flex items-center gap-1'>
            <span className='font-semibold'>{k}:</span> {String(v)}
          </span>
        ))}
      </div>
    </div>
  )
}

// ─── Table of Contents ───────────────────────────────────────────────────────

interface TocItem {
  id: string
  text: string
  level: number
}

const extractToc = (markdown: string): TocItem[] => {
  const lines = markdown.split('\n')
  const items: TocItem[] = []
  for (const line of lines) {
    const match = /^(#{1,6})\s+(.+)$/.exec(line.trim())
    if (match && match[1] && match[2]) {
      const level = match[1].length
      const text = match[2].replace(/\*\*|__|\*|_|`|~~|#+/g, '').trim()
      const id = text
        .toLowerCase()
        .replace(/[^\w\s-]/g, '')
        .replace(/\s+/g, '-')
        .replace(/-+/g, '-')
      items.push({ id, text, level })
    }
  }
  return items
}

const TableOfContents = ({
  items,
  onClose,
}: {
  items: TocItem[]
  onClose: () => void
}) => {
  if (items.length === 0) return null
  const minLevel = Math.min(...items.map((i) => i.level))

  return (
    <div className='absolute top-0 right-0 bottom-0 z-30 w-72 bg-white/95 dark:bg-zinc-900/95 backdrop-blur-sm border-l border-zinc-200 dark:border-zinc-800 flex flex-col shadow-xl'>
      <div className='flex items-center justify-between px-4 py-3 border-b border-zinc-200 dark:border-zinc-800 shrink-0'>
        <span className='text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400'>
          Table of Contents
        </span>
        <button
          onClick={onClose}
          className='p-1 rounded hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-500 dark:text-zinc-400 transition-colors'
        >
          <X className='w-3.5 h-3.5' />
        </button>
      </div>
      <nav className='flex-1 overflow-y-auto p-3 space-y-0.5'>
        {items.map((item, i) => (
          <a
            key={i}
            href={`#${item.id}`}
            onClick={onClose}
            style={{ paddingLeft: `${(item.level - minLevel) * 12 + 8}px` }}
            className='block py-1.5 pr-2 text-sm rounded text-zinc-600 dark:text-zinc-400 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 transition-colors truncate'
          >
            {item.text}
          </a>
        ))}
      </nav>
    </div>
  )
}

// ─── Download Helpers ────────────────────────────────────────────────────────

const handleMarkdownDownload = async (
  content: string,
  requestedFilename: string
) => {
  let filePicked = false
  try {
    if ('showSaveFilePicker' in window) {
      const handle = await (window as any).showSaveFilePicker({
        suggestedName: requestedFilename,
        types: [
          {
            description: 'Markdown File',
            accept: { 'text/markdown': ['.md'] },
          },
        ],
      })
      const writable = await handle.createWritable()
      await writable.write(content)
      await writable.close()
      filePicked = true
    }
  } catch (err: any) {
    if (err.name !== 'AbortError') console.error(err)
    if (err.name === 'AbortError') return
  }
  if (filePicked) return
  const blob = new Blob([content], { type: 'text/markdown' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = requestedFilename
  a.click()
  URL.revokeObjectURL(url)
}

/** Strip `dark` so Tailwind `dark:` variants and `.dark` rules don't apply in exports. */
const stripDarkClass = (className: string) =>
  className
    .replace(/\bdark\b/g, '')
    .replace(/\s+/g, ' ')
    .trim()

/**
 * Light-mode markdown colors for PDF/DOC export.
 * Print/PDF always renders on a white page — never inherit app dark-theme colors.
 */
const MARKDOWN_EXPORT_LIGHT_STYLES = `
  html, body {
    background-color: #ffffff !important;
    color: #3f3f46;
  }
  h1 { color: #18181b; border-bottom-color: #e4e4e7; }
  h2 { color: #27272a; border-bottom-color: #e4e4e7; }
  h3, h4, h5 { color: #27272a; }
  h6 { color: #71717a; }
  p, li, em, td, th { color: #3f3f46; }
  blockquote {
    background-color: #ecfdf5 !important;
    border-left-color: #10b981 !important;
    color: #52525b !important;
  }
  strong { color: #18181b; }
  a { color: #059669; }
  code:not(pre code) {
    background-color: #f4f4f5 !important;
    color: #059669 !important;
    border-color: #e4e4e7 !important;
  }
  hr { border-color: #e4e4e7; }
  thead { background-color: #f4f4f5; color: #71717a; }
  table { color: #3f3f46; }
  tr { background-color: #ffffff; }
  del { color: #a1a1aa; }
`

const MARKDOWN_EXPORT_PRINT_STYLES = `
  @media print {
    @page { margin: 0; }
    html, body {
      background-color: #ffffff !important;
      color: #3f3f46 !important;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    body { margin: 0; padding: 15mm; }
    * { overflow: visible !important; }
    h1 { color: #18181b !important; border-bottom-color: #e4e4e7 !important; }
    h2 { color: #27272a !important; border-bottom-color: #e4e4e7 !important; }
    h3, h4, h5 { color: #27272a !important; }
    h6 { color: #71717a !important; }
    p, li, em, td, th { color: #3f3f46 !important; }
    blockquote {
      background-color: #ecfdf5 !important;
      border-left-color: #10b981 !important;
      color: #52525b !important;
    }
    strong { color: #18181b !important; }
    a { color: #059669 !important; }
    code:not(pre code) {
      background-color: #f4f4f5 !important;
      color: #059669 !important;
      border-color: #e4e4e7 !important;
    }
    hr { border-color: #e4e4e7 !important; }
    thead { background-color: #f4f4f5 !important; color: #71717a !important; }
    table { color: #3f3f46 !important; }
    tr { background-color: #ffffff !important; }
    del { color: #a1a1aa !important; }
  }
`

const handleDocDownload = async (
  htmlContent: string,
  requestedFilename: string
) => {
  const header =
    "<html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'><head><meta charset='utf-8'><title>Export Document</title><style>" +
    MARKDOWN_EXPORT_LIGHT_STYLES +
    '</style></head><body>'
  const footer = '</body></html>'
  const sourceHTML = header + htmlContent + footer
  let filePicked = false
  try {
    if ('showSaveFilePicker' in window) {
      const handle = await (window as any).showSaveFilePicker({
        suggestedName: requestedFilename,
        types: [
          {
            description: 'Word Document',
            accept: { 'application/msword': ['.doc'] },
          },
        ],
      })
      const writable = await handle.createWritable()
      await writable.write(sourceHTML)
      await writable.close()
      filePicked = true
    }
  } catch (err: any) {
    if (err.name !== 'AbortError') console.error(err)
    if (err.name === 'AbortError') return
  }
  if (filePicked) return
  const blob = new Blob([sourceHTML], {
    type: 'application/msword;charset=utf-8',
  })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = requestedFilename
  a.click()
  URL.revokeObjectURL(url)
}

const handlePdfDownload = async (
  element: HTMLElement,
  requestedFilename: string
) => {
  try {
    const iframe = document.createElement('iframe')
    Object.assign(iframe.style, {
      position: 'fixed',
      right: '0',
      bottom: '0',
      width: '0',
      height: '0',
      border: '0',
    })
    document.body.appendChild(iframe)
    const doc = iframe.contentWindow?.document
    if (!doc) return
    doc.open()
    const styles = Array.from(
      document.querySelectorAll('style, link[rel="stylesheet"]')
    )
      .map((s) => s.outerHTML)
      .join('\n')
    const lightClassName = stripDarkClass(document.documentElement.className)
    const title = requestedFilename.replace(/\.pdf$/, '')
    doc.write(`
      <html class="${lightClassName}">
        <head>
          <title>${title}</title>
          ${styles}
          <style>
            ${MARKDOWN_EXPORT_LIGHT_STYLES}
            ${MARKDOWN_EXPORT_PRINT_STYLES}
          </style>
        </head>
        <body class="${lightClassName} bg-white">
          <div class="p-8">${element.innerHTML}</div>
        </body>
      </html>
    `)
    doc.close()
    iframe.contentWindow?.focus()
    setTimeout(() => {
      iframe.contentWindow?.print()
      setTimeout(() => {
        document.body.removeChild(iframe)
      }, 1000)
    }, 500)
  } catch (err) {
    console.error('Failed to generate PDF:', err)
  }
}

// ─── Markdown Components ─────────────────────────────────────────────────────

const buildMdComponents = (): React.ComponentProps<
  typeof ReactMarkdown
>['components'] => ({
  h1: ({ children, id }) => (
    <h1
      id={id}
      className='text-3xl font-bold text-zinc-900 dark:text-zinc-100 mt-8 mb-4 pb-2 border-b border-zinc-200 dark:border-zinc-700 first:mt-0 leading-tight scroll-mt-4'
    >
      {children}
    </h1>
  ),
  h2: ({ children, id }) => (
    <h2
      id={id}
      className='text-2xl font-bold text-zinc-800 dark:text-zinc-200 mt-7 mb-3 pb-1.5 border-b border-zinc-200 dark:border-zinc-700 leading-tight scroll-mt-4'
    >
      {children}
    </h2>
  ),
  h3: ({ children, id }) => (
    <h3
      id={id}
      className='text-xl font-semibold text-zinc-800 dark:text-zinc-200 mt-6 mb-2.5 leading-tight scroll-mt-4'
    >
      {children}
    </h3>
  ),
  h4: ({ children, id }) => (
    <h4
      id={id}
      className='text-lg font-semibold text-zinc-700 dark:text-zinc-300 mt-5 mb-2 leading-tight scroll-mt-4'
    >
      {children}
    </h4>
  ),
  h5: ({ children, id }) => (
    <h5
      id={id}
      className='text-base font-semibold text-zinc-700 dark:text-zinc-300 mt-4 mb-1.5 leading-tight scroll-mt-4'
    >
      {children}
    </h5>
  ),
  h6: ({ children, id }) => (
    <h6
      id={id}
      className='text-sm font-semibold text-zinc-500 dark:text-zinc-400 mt-4 mb-1.5 uppercase tracking-wide leading-tight scroll-mt-4'
    >
      {children}
    </h6>
  ),
  p: ({ children }) => (
    <p className='text-zinc-700 dark:text-zinc-300 leading-7 mb-4 last:mb-0'>
      {children}
    </p>
  ),
  a: ({ href, children, title }) => (
    <a
      href={href}
      title={title}
      target='_blank'
      rel='noopener noreferrer'
      className='text-emerald-600 dark:text-emerald-400 underline underline-offset-2 hover:text-emerald-700 dark:hover:text-emerald-300 transition-colors'
    >
      {children}
    </a>
  ),
  strong: ({ children }) => (
    <strong className='font-bold text-zinc-900 dark:text-zinc-100'>
      {children}
    </strong>
  ),
  em: ({ children }) => (
    <em className='italic text-zinc-700 dark:text-zinc-300'>{children}</em>
  ),
  del: ({ children }) => (
    <del className='line-through text-zinc-400 dark:text-zinc-500'>
      {children}
    </del>
  ),
  ul: ({ children }) => (
    <ul className='list-disc pl-6 mb-4 space-y-1.5 text-zinc-700 dark:text-zinc-300'>
      {children}
    </ul>
  ),
  ol: ({ children }) => (
    <ol className='list-decimal pl-6 mb-4 space-y-1.5 text-zinc-700 dark:text-zinc-300'>
      {children}
    </ol>
  ),
  li: ({ children }) => <li className='leading-7'>{children}</li>,
  blockquote: ({ children }) => (
    <blockquote className='border-l-4 border-emerald-500 dark:border-emerald-400 pl-4 py-0.5 my-4 bg-emerald-50 dark:bg-emerald-950/20 rounded-r-md text-zinc-600 dark:text-zinc-400 italic'>
      {children}
    </blockquote>
  ),
  // ── Code (inline & fenced) ──────────────────────────────────────────────
  // Fenced blocks are pre > code in react-markdown; Mermaid/FencedCodeBlock
  // already draw their own card — `pre` must not add a second container.
  code: ({ className, children, ...props }: any) => {
    const match = /language-([\w-]+)/.exec(className || '')
    const lang = match?.[1]
    const codeString = String(children).replace(/\n$/, '')

    // Mermaid diagram
    if (lang === 'mermaid') {
      return <MermaidDiagram chart={codeString} />
    }

    // Fenced code block with language → minimal highlighted card
    if (lang) {
      return <FencedCodeBlock language={lang} code={codeString} />
    }

    // Untagged fence (still a block — className may be empty but multiline)
    if (codeString.includes('\n')) {
      return (
        <pre className='relative my-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/50 p-5 min-h-28 overflow-x-auto text-zinc-800 dark:text-zinc-200 text-sm font-mono leading-relaxed'>
          <code className='bg-transparent border-none p-0 text-inherit'>
            {children}
          </code>
        </pre>
      )
    }

    // Inline code
    return (
      <code
        className={cn(
          'px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800/50 text-emerald-600 dark:text-emerald-400 font-mono text-[0.875em] border border-zinc-200 dark:border-zinc-700/50',
          className
        )}
        {...props}
      >
        {children}
      </code>
    )
  },
  pre: ({ children }) => <>{children}</>,
  hr: () => <hr className='my-6 border-zinc-200 dark:border-zinc-700' />,
  table: ({ children }) => (
    <div className='my-4 max-w-full overflow-x-auto overscroll-x-contain rounded-xl border border-zinc-200 dark:border-zinc-700'>
      <table className='w-max min-w-full text-sm text-left text-zinc-700 dark:text-zinc-300 border-collapse'>
        {children}
      </table>
    </div>
  ),
  thead: ({ children }) => (
    <thead className='bg-zinc-100 dark:bg-zinc-800 text-xs uppercase text-zinc-500 dark:text-zinc-400'>
      {children}
    </thead>
  ),
  tbody: ({ children }) => (
    <tbody className='[&_tr:last-child>td]:border-b-0'>{children}</tbody>
  ),
  tr: ({ children }) => (
    <tr className='bg-white dark:bg-zinc-900 hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition-colors'>
      {children}
    </tr>
  ),
  th: ({ children }) => (
    <th className='whitespace-nowrap px-4 py-3 font-semibold text-zinc-700 dark:text-zinc-300 border-b border-r border-zinc-200 dark:border-zinc-700 last:border-r-0'>
      {children}
    </th>
  ),
  td: ({ children }) => (
    <td className='whitespace-nowrap px-4 py-3 border-b border-r border-zinc-200 dark:border-zinc-700 last:border-r-0'>
      {children}
    </td>
  ),
  img: ({ src, alt, title }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      title={title}
      className='max-w-full h-auto rounded-lg my-4 shadow-md border border-zinc-200 dark:border-zinc-700'
    />
  ),
  input: ({ type, checked, disabled }) => (
    <input
      type={type}
      checked={checked}
      disabled={disabled}
      readOnly
      className={cn('mr-2 align-middle', type === 'checkbox' && 'jr-checkbox')}
    />
  ),
  // Footnotes section
  section: ({ children, className, ...props }: any) => {
    if (className?.includes('footnotes')) {
      return (
        <section
          className='mt-10 pt-6 border-t border-zinc-200 dark:border-zinc-700 text-sm text-zinc-500 dark:text-zinc-400'
          {...props}
        >
          <p className='text-xs font-bold uppercase tracking-wider text-zinc-400 dark:text-zinc-500 mb-3'>
            Footnotes
          </p>
          {children}
        </section>
      )
    }
    return (
      <section className={className} {...props}>
        {children}
      </section>
    )
  },
})

// ─── Rehype sanitize schema allowing math & slug attrs ───────────────────────

const rehypeSchema = {
  ...defaultSchema,
  attributes: {
    ...defaultSchema.attributes,
    '*': [
      ...(defaultSchema.attributes?.['*'] ?? []),
      'className',
      'class',
      'id',
      'style',
      'align',
      'width',
      'height',
    ],
    div: [
      ...(defaultSchema.attributes?.div ?? []),
      'className',
      'class',
      'style',
      'align',
    ],
    span: [
      ...(defaultSchema.attributes?.span ?? []),
      'className',
      'class',
      'style',
      'aria-hidden',
    ],
    a: [
      ...(defaultSchema.attributes?.a ?? []),
      'target',
      'rel',
      'className',
      'class',
      'style',
    ],
    img: [
      ...(defaultSchema.attributes?.img ?? []),
      'src',
      'alt',
      'title',
      'width',
      'height',
      'className',
      'class',
      'style',
    ],
    table: [
      ...(defaultSchema.attributes?.table ?? []),
      'className',
      'class',
      'style',
      'align',
    ],
    td: [
      ...(defaultSchema.attributes?.td ?? []),
      'colSpan',
      'rowSpan',
      'align',
      'style',
    ],
    th: [
      ...(defaultSchema.attributes?.th ?? []),
      'colSpan',
      'rowSpan',
      'align',
      'style',
    ],
    details: [...(defaultSchema.attributes?.details ?? []), 'open'],
    math: ['className', 'style'],
    'math-inline': ['className', 'style'],
    'math-display': ['className', 'style'],
    annotation: ['encoding'],
    semantics: [],
    mrow: [],
    mi: ['mathvariant'],
    mo: [],
    mn: [],
    msup: [],
    msub: [],
    mfrac: ['linethickness'],
    mspace: ['width', 'height', 'depth'],
    svg: [
      'viewBox',
      'xmlns',
      'width',
      'height',
      'role',
      'focusable',
      'aria-hidden',
    ],
    path: [
      'd',
      'fill',
      'stroke',
      'strokeWidth',
      'strokeLinecap',
      'strokeLinejoin',
    ],
    g: ['transform', 'fill', 'stroke'],
    use: ['href', 'x', 'y'],
    defs: [],
    symbol: ['id', 'viewBox'],
  },
  tagNames: [
    ...(defaultSchema.tagNames ?? []),
    // Common HTML often written inline in markdown
    'div',
    'span',
    'section',
    'article',
    'aside',
    'header',
    'footer',
    'main',
    'nav',
    'figure',
    'figcaption',
    'details',
    'summary',
    'mark',
    'kbd',
    'sub',
    'sup',
    'abbr',
    'cite',
    'q',
    'time',
    'video',
    'audio',
    'source',
    // KaTeX / SVG
    'math',
    'annotation',
    'semantics',
    'mrow',
    'mi',
    'mo',
    'mn',
    'msup',
    'msub',
    'mfrac',
    'mspace',
    'svg',
    'path',
    'g',
    'use',
    'defs',
    'symbol',
  ],
}

// ─── Props ───────────────────────────────────────────────────────────────────

interface MarkdownEditorProps {
  content: string
  onChange: (value: string) => void
  readOnly?: boolean
  onFileDrop?: (file: File) => Promise<void>
  slug?: string | null
  /**
   * Shared markdown link with previewOnly — hide source pane and editing chrome.
   * Owners editing their own doc must not pass this.
   */
  sharePreviewOnly?: boolean
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function MarkdownEditor({
  content,
  onChange,
  readOnly = false,
  onFileDrop,
  slug,
  sharePreviewOnly = false,
}: MarkdownEditorProps) {
  const [leftWidth, setLeftWidth] = useState(50)
  const [isDragging, setIsDragging] = useState(false)
  const [isDragOver, setIsDragOver] = useState(false)
  const [showToc, setShowToc] = useState(false)
  const [mobilePane, setMobilePane] = useState<'source' | 'preview'>('source')
  const [searchHighlights, setSearchHighlights] = useState<{
    matches: SearchMatch[]
    active: number
  }>({ matches: [], active: -1 })
  const [sourceWidth, setSourceWidth] = useState(0)
  // Default expanded (false); hydrate from localStorage after mount (SSR-safe).
  const [isSourceCollapsed, setIsSourceCollapsed] = useState(false)
  const containerRef = React.useRef<HTMLDivElement>(null)
  const textareaRef = React.useRef<HTMLTextAreaElement>(null)
  const searchMirrorRef = React.useRef<HTMLDivElement>(null)
  const previewRef = React.useRef<HTMLDivElement>(null)
  /** Live width while dragging — avoids re-rendering the preview every move. */
  const leftWidthRef = React.useRef(50)
  const draggingRef = React.useRef(false)
  const resizeRafRef = React.useRef<number | null>(null)
  /** Which pane is driving scroll sync — blocks echo until the lock clears. */
  const scrollDriverRef = React.useRef<'source' | 'preview' | null>(null)
  const scrollUnlockTimerRef = React.useRef<ReturnType<
    typeof setTimeout
  > | null>(null)
  const scrollRafRef = React.useRef<number | null>(null)

  const effectivelyCollapsed = sharePreviewOnly || isSourceCollapsed
  const effectivelyReadOnly = readOnly || sharePreviewOnly

  useEffect(() => {
    const textarea = textareaRef.current
    if (!textarea || typeof ResizeObserver === 'undefined') return
    const update = () => setSourceWidth(textarea.clientWidth)
    const observer = new ResizeObserver(update)
    observer.observe(textarea)
    update()
    return () => observer.disconnect()
  }, [sharePreviewOnly])

  React.useLayoutEffect(() => {
    const textarea = textareaRef.current
    const mirror = searchMirrorRef.current
    if (textarea && mirror)
      mirror.style.transform = `translate(${-textarea.scrollLeft}px, ${-textarea.scrollTop}px)`
  }, [searchHighlights])

  const highlightedSource = useMemo(() => {
    const parts: React.ReactNode[] = []
    let offset = 0
    searchHighlights.matches.forEach((match, index) => {
      parts.push(content.slice(offset, match.start))
      parts.push(
        <mark
          key={`${match.start}-${match.end}`}
          className={cn(
            'jr-search-match !text-transparent',
            index === searchHighlights.active && 'jr-search-match-active'
          )}
          data-active-search-match={
            index === searchHighlights.active || undefined
          }
        >
          {content.slice(match.start, match.end)}
        </mark>
      )
      offset = match.end
    })
    parts.push(content.slice(offset))
    return parts
  }, [content, searchHighlights])

  useEffect(() => {
    if (sharePreviewOnly) return
    setIsSourceCollapsed(readSourceCollapsedPreference())
  }, [sharePreviewOnly])

  // Prefetch mermaid so the first diagram does not wait on the network chunk
  useEffect(() => {
    preloadMermaid()
  }, [])

  const toggleSourceCollapsed = React.useCallback(() => {
    setIsSourceCollapsed((prev) => {
      const next = !prev
      writeSourceCollapsedPreference(next)
      return next
    })
  }, [])

  const debouncedContent = useDebounce(content, 150)

  // Parse front-matter, stripping it from the rendered body
  const { frontMatter, markdownBody } = useMemo(() => {
    try {
      const parsed = matter(debouncedContent)
      return { frontMatter: parsed.data, markdownBody: parsed.content }
    } catch {
      return { frontMatter: {}, markdownBody: debouncedContent }
    }
  }, [debouncedContent])

  // Table of Contents items
  const tocItems = useMemo(() => extractToc(markdownBody), [markdownBody])

  // Pre-build md components (stable ref avoids re-creating components on every render)
  const mdComponents = useMemo(() => buildMdComponents(), [])

  // ── Scroll sync (rAF-throttled + driver lock to avoid jitter/echo) ─────────
  const syncScrollPercent = React.useCallback(
    (driver: 'source' | 'preview') => {
      if (effectivelyCollapsed) return
      const source = textareaRef.current
      const preview = previewRef.current
      if (!source || !preview) return

      // Ignore echo events from the pane we just scrolled programmatically
      if (scrollDriverRef.current && scrollDriverRef.current !== driver) return

      const from = driver === 'source' ? source : preview
      const to = driver === 'source' ? preview : source
      const fromMax = from.scrollHeight - from.clientHeight
      const toMax = to.scrollHeight - to.clientHeight
      if (fromMax <= 0 || toMax <= 0) return

      scrollDriverRef.current = driver
      const pct = from.scrollTop / fromMax
      to.scrollTop = pct * toMax

      if (scrollUnlockTimerRef.current)
        clearTimeout(scrollUnlockTimerRef.current)
      // Keep lock past the browser's secondary scroll events
      scrollUnlockTimerRef.current = setTimeout(() => {
        scrollDriverRef.current = null
        scrollUnlockTimerRef.current = null
      }, 80)
    },
    [effectivelyCollapsed]
  )

  const scheduleScrollSync = React.useCallback(
    (driver: 'source' | 'preview') => {
      if (scrollRafRef.current != null)
        cancelAnimationFrame(scrollRafRef.current)
      scrollRafRef.current = requestAnimationFrame(() => {
        scrollRafRef.current = null
        syncScrollPercent(driver)
      })
    },
    [syncScrollPercent]
  )

  const onTextareaScroll = React.useCallback(() => {
    scheduleScrollSync('source')
  }, [scheduleScrollSync])

  const onPreviewScroll = React.useCallback(() => {
    scheduleScrollSync('preview')
  }, [scheduleScrollSync])

  useEffect(() => {
    return () => {
      if (scrollUnlockTimerRef.current)
        clearTimeout(scrollUnlockTimerRef.current)
      if (scrollRafRef.current != null)
        cancelAnimationFrame(scrollRafRef.current)
      if (resizeRafRef.current != null)
        cancelAnimationFrame(resizeRafRef.current)
    }
  }, [])

  // ── Resizing (DOM during drag; React state only on release) ────────────────
  const applyLeftWidth = React.useCallback((pct: number) => {
    const clamped = Math.min(80, Math.max(20, pct))
    leftWidthRef.current = clamped
    containerRef.current?.style.setProperty(
      '--editor-left-width',
      `${clamped}%`
    )
  }, [])

  const startResizing = React.useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      e.preventDefault()
      e.currentTarget.setPointerCapture(e.pointerId)
      draggingRef.current = true
      setIsDragging(true)
    },
    []
  )

  const onResizePointerMove = React.useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (
        !draggingRef.current ||
        !e.currentTarget.hasPointerCapture(e.pointerId)
      )
        return
      const container = containerRef.current
      if (!container) return
      const clientX = e.clientX
      if (resizeRafRef.current != null)
        cancelAnimationFrame(resizeRafRef.current)
      resizeRafRef.current = requestAnimationFrame(() => {
        resizeRafRef.current = null
        const rect = container.getBoundingClientRect()
        if (rect.width <= 0) return
        applyLeftWidth(((clientX - rect.left) / rect.width) * 100)
      })
    },
    [applyLeftWidth]
  )

  const stopResizing = React.useCallback(
    (e?: React.PointerEvent<HTMLDivElement>) => {
      if (e?.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId)
      }
      if (!draggingRef.current) return
      draggingRef.current = false
      if (resizeRafRef.current != null) {
        cancelAnimationFrame(resizeRafRef.current)
        resizeRafRef.current = null
      }
      setLeftWidth(leftWidthRef.current)
      setIsDragging(false)
    },
    []
  )

  useEffect(() => {
    leftWidthRef.current = leftWidth
    containerRef.current?.style.setProperty(
      '--editor-left-width',
      `${leftWidth}%`
    )
  }, [leftWidth])

  useEffect(() => {
    if (!isDragging) return
    const prevCursor = document.body.style.cursor
    const prevSelect = document.body.style.userSelect
    document.body.style.cursor = 'col-resize'
    document.body.style.userSelect = 'none'
    return () => {
      document.body.style.cursor = prevCursor
      document.body.style.userSelect = prevSelect
    }
  }, [isDragging])

  // ── Drag & Drop (file import) ──────────────────────────────────────────────
  const handleDragOver = (e: React.DragEvent) => {
    if (readOnly) return
    e.preventDefault()
    e.stopPropagation()
    setIsDragOver(true)
  }
  const handleDragLeave = (e: React.DragEvent) => {
    if (readOnly) return
    e.preventDefault()
    e.stopPropagation()
    setIsDragOver(false)
  }
  const handleDrop = async (e: React.DragEvent) => {
    if (readOnly) return
    e.preventDefault()
    e.stopPropagation()
    setIsDragOver(false)
    const file = e.dataTransfer.files?.[0]
    if (file && onFileDrop) await onFileDrop(file)
  }

  const frontMatterBanner =
    Object.keys(frontMatter).length > 0 ? (
      <FrontMatterBanner data={frontMatter} />
    ) : null

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div
      ref={containerRef}
      className={cn(
        'flex h-full min-h-0 w-full overflow-hidden bg-white dark:bg-[#050505] flex-col lg:flex-row relative',
        isDragging && 'select-none'
      )}
      style={{ '--editor-left-width': `${leftWidth}%` } as React.CSSProperties}
    >
      {!sharePreviewOnly && (
        <div
          role='tablist'
          aria-label='Markdown view'
          className='flex shrink-0 gap-1 border-b border-zinc-200 bg-zinc-50 p-1.5 dark:border-zinc-800 dark:bg-zinc-900 lg:hidden'
        >
          {(['source', 'preview'] as const).map((pane) => (
            <button
              key={pane}
              type='button'
              role='tab'
              aria-selected={mobilePane === pane}
              onClick={() => setMobilePane(pane)}
              className={cn(
                'flex-1 rounded-md px-3 py-2 text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500',
                mobilePane === pane
                  ? 'bg-emerald-600 text-white'
                  : 'text-zinc-600 hover:bg-zinc-200 dark:text-zinc-300 dark:hover:bg-zinc-800'
              )}
            >
              {pane === 'source' ? 'Markdown' : 'Preview'}
            </button>
          ))}
        </div>
      )}
      {/* ── Left Pane — Raw Editor ─────────────────────────────────────── */}
      {!sharePreviewOnly && (
        <div
          className={cn(
            'min-h-0 w-full flex-1 lg:w-(--editor-left-width) lg:flex-none lg:min-w-50 border-r border-zinc-200 dark:border-zinc-800 overflow-hidden flex-col relative transition-colors duration-200',
            mobilePane === 'source' ? 'flex' : 'hidden',
            isSourceCollapsed ? 'lg:hidden' : 'lg:flex',
            isDragOver ? 'bg-emerald-500/5 dark:bg-emerald-500/10' : ''
          )}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
        >
          {isDragOver && (
            <div className='absolute inset-0 z-50 flex flex-col items-center justify-center bg-white/60 dark:bg-black/60 backdrop-blur-[2px] pointer-events-none border-4 border-dashed border-emerald-500/50 rounded-lg animate-in fade-in duration-200'>
              <div className='p-6 rounded-full bg-emerald-100 dark:bg-emerald-900/30 mb-4'>
                <UploadCloud
                  size={48}
                  className='text-emerald-600 dark:text-emerald-400'
                />
              </div>
              <p className='text-xl font-bold text-emerald-700 dark:text-emerald-300'>
                Drop Markdown here
              </p>
            </div>
          )}
          <div className='flex items-center px-4 py-1 bg-linear-to-b from-gray-50 to-gray-100 dark:from-zinc-800 dark:to-zinc-900 border-b border-zinc-300 dark:border-zinc-700 h-11 shrink-0 gap-2'>
            <span className='text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider'>
              Markdown
            </span>
            <div className='flex-1' />
            <FileSearch
              text={content}
              onOpen={() => {
                setMobilePane('source')
                setIsSourceCollapsed(false)
              }}
              onHighlights={(matches, active) => {
                setSearchHighlights({ matches, active })
                if (active < 0) return
                requestAnimationFrame(() => {
                  const textarea = textareaRef.current
                  const mark =
                    searchMirrorRef.current?.querySelector<HTMLElement>(
                      '[data-active-search-match]'
                    )
                  if (!textarea || !mark) return
                  const top = mark.offsetTop
                  if (
                    top < textarea.scrollTop ||
                    top > textarea.scrollTop + textarea.clientHeight - 28
                  )
                    textarea.scrollTop = Math.max(
                      0,
                      top - textarea.clientHeight / 3
                    )
                })
              }}
            />
            <button
              onClick={() => {
                if (slug) handleMarkdownDownload(content, 'document.md')
              }}
              disabled={!slug}
              title={
                !slug
                  ? 'Save or create document first to download'
                  : 'Download Markdown (.md)'
              }
              className={cn(
                'flex items-center gap-1.5 px-2 py-1 text-xs font-medium rounded transition-colors cursor-pointer',
                !slug
                  ? 'text-zinc-400 dark:text-zinc-600 cursor-not-allowed'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-emerald-600 dark:hover:text-emerald-500 hover:bg-zinc-200/50 dark:hover:bg-zinc-700/50'
              )}
            >
              <Download size={14} />
            </button>
          </div>
          {!effectivelyReadOnly && (
            <MarkdownFormatToolbar
              textareaRef={textareaRef}
              value={content}
              onChange={onChange}
            />
          )}
          <div className='relative min-h-0 flex-1 bg-white dark:bg-[#09090b]'>
            {searchHighlights.matches.length > 0 && (
              <div
                aria-hidden='true'
                className='pointer-events-none absolute inset-0 overflow-hidden'
              >
                <div
                  ref={searchMirrorRef}
                  style={{ width: sourceWidth || '100%' }}
                  className='absolute left-0 top-0 box-border whitespace-pre-wrap break-words p-4 font-mono text-base leading-7 text-transparent sm:p-5 lg:text-sm'
                >
                  {highlightedSource}
                  {content.endsWith('\n') ? '\n' : ''}
                </div>
              </div>
            )}
            <textarea
              ref={textareaRef}
              className='relative h-full w-full p-4 sm:p-5 bg-transparent resize-none focus:outline-none dark:text-zinc-200 font-mono text-base lg:text-sm leading-7 caret-emerald-500 selection:bg-emerald-500/20 overflow-y-auto [overflow-anchor:none]'
              value={content}
              onChange={(e) => onChange(e.target.value)}
              onScroll={(event) => {
                if (searchMirrorRef.current)
                  searchMirrorRef.current.style.transform = `translate(${-event.currentTarget.scrollLeft}px, ${-event.currentTarget.scrollTop}px)`
                onTextareaScroll()
              }}
              onKeyDown={(e) => {
                if (effectivelyReadOnly) return
                const mod = e.metaKey || e.ctrlKey
                if (!mod) return
                const el = textareaRef.current
                if (!el) return
                const start = el.selectionStart
                const end = el.selectionEnd
                const applyWrap = (marker: string, ph: string) => {
                  e.preventDefault()
                  const edit = toggleInlineWrap(content, start, end, marker, ph)
                  onChange(edit.next)
                  requestAnimationFrame(() => {
                    el.focus()
                    el.setSelectionRange(edit.selStart, edit.selEnd)
                  })
                }
                if (e.key === 'b') applyWrap('**', 'bold')
                if (e.key === 'i') applyWrap('*', 'italic')
                if (e.key === 'k') {
                  e.preventDefault()
                  let s = start
                  let en = end
                  while (s < en && /\s/.test(content[s]!)) s++
                  while (en > s && /\s/.test(content[en - 1]!)) en--
                  const leading = content.slice(start, s)
                  const trailing = content.slice(en, end)
                  const inner = content.slice(s, en) || 'link'
                  const next =
                    content.slice(0, start) +
                    leading +
                    '[' +
                    inner +
                    '](https://)' +
                    trailing +
                    content.slice(end)
                  onChange(next)
                  requestAnimationFrame(() => {
                    el.focus()
                    const urlStart =
                      start + leading.length + 1 + inner.length + 2
                    el.setSelectionRange(urlStart, urlStart + 'https://'.length)
                  })
                }
              }}
              readOnly={effectivelyReadOnly}
              placeholder={
                '# Hello!\n\nStart writing markdown...\n\n- Use **bold**, *italic*\n- Add `code` blocks\n- Create tables, lists & more\n- Write $math$ or $$LaTeX$$\n- Draw ```mermaid diagrams```'
              }
              spellCheck={false}
            />
          </div>
        </div>
      )}

      {/* ── Drag Handle ───────────────────────────────────────────────── */}
      {!effectivelyCollapsed && (
        <div
          role='separator'
          aria-orientation='vertical'
          aria-label='Resize editor and preview'
          className={cn(
            'hidden lg:flex w-1.5 bg-transparent hover:bg-[#00B3B7]/30 dark:hover:bg-[#00B3B7]/20 cursor-col-resize z-40 items-center justify-center shrink-0 touch-none',
            isDragging && 'bg-[#00B3B7]/40'
          )}
          onPointerDown={startResizing}
          onPointerMove={onResizePointerMove}
          onPointerUp={stopResizing}
          onPointerCancel={stopResizing}
        />
      )}

      {/* ── Right Pane — Preview ──────────────────────────────────────── */}
      <div
        className={cn(
          'min-h-0 flex-1 overflow-hidden bg-white dark:bg-[#0a0a0a] lg:min-w-50 flex-col relative lg:flex',
          sharePreviewOnly || mobilePane === 'preview' ? 'flex' : 'hidden',
          isDragging && 'pointer-events-none'
        )}
      >
        <div className='flex items-center px-4 py-1 bg-linear-to-b from-gray-50 to-gray-100 dark:from-zinc-800 dark:to-zinc-900 border-b border-zinc-300 dark:border-zinc-700 h-11 shrink-0 gap-2'>
          <span className='text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider'>
            Preview
          </span>
          <div className='flex-1' />

          {/* Collapse / expand source pane */}
          {!sharePreviewOnly && (
            <button
              type='button'
              onClick={toggleSourceCollapsed}
              title={
                isSourceCollapsed
                  ? 'Show markdown source'
                  : 'Hide markdown source (full-width preview)'
              }
              aria-label={
                isSourceCollapsed
                  ? 'Show markdown source'
                  : 'Hide markdown source'
              }
              aria-pressed={isSourceCollapsed}
              className={cn(
                'hidden lg:flex items-center gap-1.5 px-2 py-1 text-xs font-medium rounded transition-colors cursor-pointer',
                isSourceCollapsed
                  ? 'text-emerald-600 dark:text-emerald-400 bg-emerald-100 dark:bg-emerald-900/30'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-emerald-600 dark:hover:text-emerald-500 hover:bg-zinc-200/50 dark:hover:bg-zinc-700/50'
              )}
            >
              {isSourceCollapsed ? (
                <PanelLeftOpen size={14} />
              ) : (
                <PanelLeftClose size={14} />
              )}
            </button>
          )}

          {/* Table of Contents toggle */}
          {tocItems.length > 0 && (
            <button
              onClick={() => setShowToc((v) => !v)}
              title='Table of Contents'
              aria-label='Table of contents'
              aria-pressed={showToc}
              className={cn(
                'flex items-center gap-1.5 px-2 py-1 text-xs font-medium rounded transition-colors',
                showToc
                  ? 'text-emerald-600 dark:text-emerald-400 bg-emerald-100 dark:bg-emerald-900/30'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-emerald-600 dark:hover:text-emerald-500 hover:bg-zinc-200/50 dark:hover:bg-zinc-700/50'
              )}
            >
              <List size={14} />
              <span>Contents</span>
            </button>
          )}

          <button
            onClick={() => {
              if (slug && previewRef.current)
                handlePdfDownload(previewRef.current, 'document.pdf')
            }}
            disabled={!slug}
            aria-label='Download as PDF'
            title={
              !slug
                ? 'Save or create document first to download'
                : 'Download as PDF (.pdf)'
            }
            className={cn(
              'flex items-center gap-1.5 px-2 py-1 text-xs font-medium rounded transition-colors cursor-pointer',
              !slug
                ? 'text-zinc-400 dark:text-zinc-600 cursor-not-allowed'
                : 'text-zinc-600 dark:text-zinc-400 hover:text-red-600 dark:hover:text-red-500 hover:bg-zinc-200/50 dark:hover:bg-zinc-700/50'
            )}
          >
            <Download size={14} />
            <span>PDF</span>
          </button>
          <button
            onClick={() => {
              if (slug && previewRef.current)
                handleDocDownload(previewRef.current.innerHTML, 'document.doc')
            }}
            disabled={!slug}
            aria-label='Download as Word document'
            title={
              !slug
                ? 'Save or create document first to download'
                : 'Download as Word Document (.doc)'
            }
            className={cn(
              'flex items-center gap-1.5 px-2 py-1 text-xs font-medium rounded transition-colors cursor-pointer',
              !slug
                ? 'text-zinc-400 dark:text-zinc-600 cursor-not-allowed'
                : 'text-zinc-600 dark:text-zinc-400 hover:text-blue-600 dark:hover:text-blue-500 hover:bg-zinc-200/50 dark:hover:bg-zinc-700/50'
            )}
          >
            <Download size={14} />
            <span>DOC</span>
          </button>
        </div>

        {/* Preview body + ToC overlay */}
        <div className='relative flex-1 overflow-hidden'>
          {showToc && (
            <TableOfContents
              items={tocItems}
              onClose={() => setShowToc(false)}
            />
          )}

          <div
            ref={previewRef}
            className='h-full overflow-auto p-4 sm:p-6 lg:p-8 [overflow-anchor:none] select-text break-words'
            onScroll={effectivelyCollapsed ? undefined : onPreviewScroll}
          >
            {debouncedContent.trim() ? (
              <>
                {frontMatterBanner}
                <ReactMarkdown
                  remarkPlugins={[remarkGfm, remarkMath]}
                  rehypePlugins={[
                    rehypeRaw,
                    [rehypeSanitize, rehypeSchema],
                    rehypeKatex,
                    rehypeSlug,
                  ]}
                  components={mdComponents}
                >
                  {markdownBody}
                </ReactMarkdown>
              </>
            ) : (
              <div className='h-full flex items-center justify-center'>
                <p className='text-zinc-400 dark:text-zinc-600 text-sm italic'>
                  Preview will appear here as you type...
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

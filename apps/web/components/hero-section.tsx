'use client'

import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import Link from 'next/link'
import {
  ArrowRight,
  Braces,
  Code2,
  FileText,
  FolderOpen,
  GitCompareArrows,
  GitBranch,
  ListTree,
  MoonStar,
  Pause,
  Play,
  Sun,
  Sunrise,
  Sunset,
  Type,
} from 'lucide-react'
import styles from '@/app/landing-hero.module.css'

const stages = [
  { label: 'Format', time: 0, icon: Braces },
  { label: 'Graph', time: 3, icon: GitBranch },
  { label: 'Tree', time: 6.9, icon: ListTree },
] as const

const previews = [
  {
    id: 'json',
    label: 'JSON',
    headline: ['See what’s', 'inside your JSON.'],
    icon: Braces,
    asset: 'editor-walkthrough',
    href: '/editor?view=formatter',
    description:
      'Explore the Midnight Radio schedule in Formatter, Graph, and Tree.',
  },
  {
    id: 'text',
    label: 'Text',
    headline: ['Make room for', 'rich text.'],
    icon: Type,
    asset: 'text-walkthrough',
    href: '/editor/text',
    description: 'Write and format the host’s notes for tonight’s broadcast.',
  },
  {
    id: 'markdown',
    label: 'Markdown',
    headline: ['Make', 'Markdown come alive.'],
    icon: FileText,
    asset: 'markdown-walkthrough',
    href: '/editor/markdown',
    description: 'Build a crew runbook with a schedule and a live preview.',
  },
  {
    id: 'html',
    label: 'HTML',
    headline: ['Watch your', 'HTML take shape.'],
    icon: Code2,
    asset: 'html-walkthrough',
    href: '/editor/html',
    description: 'Preview the station’s on-air card as its status changes.',
  },
  {
    id: 'diff',
    label: 'Diff Checker',
    headline: ['Spot what changed', 'with Diff Checker.'],
    icon: GitCompareArrows,
    asset: 'diff-walkthrough',
    href: '/diff',
    description: 'Spot a new segment and a time change in the revised lineup.',
  },
] as const

const reducedMotionQuery = '(prefers-reduced-motion: reduce)'

const greetings = {
  welcome: { text: 'Hello there', icon: Braces },
  morning: { text: 'Good morning', icon: Sunrise },
  afternoon: { text: 'Good afternoon', icon: Sun },
  evening: { text: 'Good evening', icon: Sunset },
  night: { text: 'Hello, night owl', icon: MoonStar },
} as const

function LocalGreeting() {
  const [period, setPeriod] = useState<keyof typeof greetings>('welcome')

  useEffect(() => {
    function updateGreeting() {
      const hour = new Date().getHours()
      if (hour < 5 || hour >= 22) setPeriod('night')
      else if (hour < 12) setPeriod('morning')
      else if (hour < 17) setPeriod('afternoon')
      else setPeriod('evening')
    }

    updateGreeting()
    const timer = window.setInterval(updateGreeting, 60_000)
    window.addEventListener('focus', updateGreeting)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('focus', updateGreeting)
    }
  }, [])

  const { text, icon: Icon } = greetings[period]

  return (
    <p className={styles.greeting} data-period={period}>
      <span className={styles.greetingIcon} aria-hidden='true'>
        <Icon size={16} />
      </span>
      <code>
        <span className={styles.greetingSyntax} aria-hidden='true'>
          {'{ "hello": "'}
        </span>
        <span key={period} className={styles.greetingValue}>
          {text}
        </span>
        <span className={styles.greetingSyntax} aria-hidden='true'>
          {'" }'}
        </span>
      </code>
    </p>
  )
}

function subscribeToMotionPreference(onChange: () => void) {
  const media = window.matchMedia(reducedMotionQuery)
  media.addEventListener('change', onChange)
  return () => media.removeEventListener('change', onChange)
}

export default function HeroSection({
  showWorkspace,
}: {
  showWorkspace: boolean
}) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const reducedMotion = useSyncExternalStore(
    subscribeToMotionPreference,
    () => window.matchMedia(reducedMotionQuery).matches,
    () => true
  )
  const [playing, setPlaying] = useState(false)
  const [playPreference, setPlayPreference] = useState<boolean | null>(null)
  const [previewIndex, setPreviewIndex] = useState(0)
  const preview = previews[previewIndex] ?? previews[0]
  const shouldPlay = playPreference ?? !reducedMotion
  const [activeStage, setActiveStage] = useState(0)

  useEffect(() => {
    const video = videoRef.current
    if (!video) return
    if (shouldPlay) void video.play().catch(() => {})
    else video.pause()
  }, [preview.id, shouldPlay])

  function selectPreview(index: number) {
    if (index === previewIndex) return
    setPlaying(false)
    setActiveStage(0)
    setPreviewIndex(index)
  }

  function jumpToStage(index: number, time: number) {
    const video = videoRef.current
    if (!video) return
    video.currentTime = time
    setActiveStage(index)
    video.preload = 'auto'
  }

  function togglePlayback() {
    const video = videoRef.current
    if (!video) return
    const next = video.paused
    setPlayPreference(next)
    if (next) void video.play().catch(() => {})
    else video.pause()
  }

  return (
    <section aria-labelledby='landing-title' className={styles.hero}>
      <div className='relative mx-auto max-w-[1280px] px-4 pt-9 pb-12 text-center sm:px-8 sm:pt-13 sm:pb-16'>
        <LocalGreeting />
        <h1
          id='landing-title'
          className={`${styles.title} mx-auto my-0 max-w-[22ch] text-balance font-space-grotesk text-[clamp(2.4rem,5.7vw,4.75rem)] leading-[1.02] font-bold tracking-[-0.06em] text-[#192c34]`}
        >
          {previews.map(({ id, headline: [lead, accent] }) => {
            const active = preview.id === id

            return (
              <span
                key={id}
                className={styles.titleLine}
                aria-hidden={active ? undefined : true}
              >
                {lead}{' '}
                <span
                  className={active ? styles.headline : undefined}
                  data-format={id}
                >
                  {accent}
                </span>
              </span>
            )
          })}
        </h1>
        <p className='mx-auto mt-4 max-w-[52ch] text-pretty text-base leading-relaxed text-[#465f65] sm:text-lg'>
          Explore JSON, write in Text or Markdown, preview HTML, and compare
          changes between files.
        </p>
        <div className='mt-5 flex flex-wrap justify-center gap-2.5'>
          <Link
            href='/editor?view=formatter'
            className='inline-flex min-h-11 items-center gap-2 rounded-lg bg-[#086d68] px-3.5 text-sm font-semibold text-white no-underline hover:bg-[#065652]'
          >
            Open editor <ArrowRight size={16} aria-hidden='true' />
          </Link>
          {showWorkspace && (
            <Link
              href='/workspace'
              className='inline-flex min-h-11 items-center gap-2 rounded-lg border border-[#b8ceca] bg-white px-3.5 text-sm font-semibold text-[#183f40] no-underline hover:bg-[#edf8f5]'
            >
              <FolderOpen size={16} aria-hidden='true' /> Open Workspace
            </Link>
          )}
        </div>

        <figure
          className={styles.stage}
          data-preview={preview.id}
          data-playing={playing}
        >
          <div className={styles.controls}>
            <div
              role='group'
              aria-label='Product walkthroughs'
              className={styles.formats}
            >
              {previews.map(({ id, label, icon: Icon }, index) => (
                <button
                  key={id}
                  type='button'
                  aria-pressed={preview.id === id}
                  aria-controls='landing-title landing-editor-video'
                  onClick={() => selectPreview(index)}
                  className={styles.chapter}
                >
                  <Icon size={15} aria-hidden='true' /> {label}
                </button>
              ))}
            </div>
            <button
              type='button'
              aria-label={playing ? 'Pause walkthrough' : 'Play walkthrough'}
              aria-controls='landing-editor-video'
              onClick={togglePlayback}
              className={styles.playback}
            >
              {playing ? (
                <Pause size={17} aria-hidden='true' />
              ) : (
                <Play size={17} aria-hidden='true' />
              )}
            </button>
          </div>
          <div className={styles.screen} data-preview={preview.id}>
            <video
              key={preview.id}
              id='landing-editor-video'
              ref={videoRef}
              aria-label={preview.description}
              poster={`/landing/${preview.asset}-poster.webp`}
              preload='none'
              width={1200}
              height={620}
              muted
              playsInline
              onPlay={() => setPlaying(true)}
              onPause={() => setPlaying(false)}
              onEnded={() => {
                if (shouldPlay)
                  selectPreview((previewIndex + 1) % previews.length)
              }}
              onTimeUpdate={(event) => {
                if (preview.id !== 'json') return
                const time = event.currentTarget.currentTime
                setActiveStage(
                  time >= stages[2].time ? 2 : time >= stages[1].time ? 1 : 0
                )
              }}
            >
              <source src={`/landing/${preview.asset}.mp4`} type='video/mp4' />
              <source
                src={`/landing/${preview.asset}.webm`}
                type='video/webm'
              />
            </video>
          </div>
          <figcaption className={styles.previewFooter}>
            {preview.id === 'json' ? (
              <div
                role='group'
                aria-label='JSON walkthrough chapters'
                className='flex flex-wrap gap-1'
              >
                {stages.map(({ label, time, icon: Icon }, index) => (
                  <button
                    key={label}
                    type='button'
                    aria-pressed={activeStage === index}
                    aria-controls='landing-editor-video'
                    onClick={() => jumpToStage(index, time)}
                    className={styles.chapter}
                  >
                    <Icon size={14} aria-hidden='true' /> {label}
                  </button>
                ))}
              </div>
            ) : (
              <span className='text-left text-xs text-[#426168]'>
                {preview.description}
              </span>
            )}
            <Link
              href={preview.href}
              className='ml-auto inline-flex shrink-0 items-center gap-1 px-1 py-2 text-xs font-semibold text-[#086d68] hover:underline'
            >
              Try {preview.label} <ArrowRight size={14} aria-hidden='true' />
            </Link>
          </figcaption>
          {(['left', 'right'] as const).map((side) => (
            <div
              key={side}
              role='group'
              aria-label={
                side === 'left'
                  ? 'Side editor shortcuts'
                  : 'Side preview and comparison shortcuts'
              }
              className={styles.dock}
              data-side={side}
            >
              {previews.map(({ id, label, icon: Icon }, index) => {
                if (index < 3 !== (side === 'left')) return null

                return (
                  <button
                    key={id}
                    type='button'
                    className={styles.node}
                    data-format={id}
                    aria-pressed={preview.id === id}
                    aria-controls='landing-title landing-editor-video'
                    onClick={() => selectPreview(index)}
                  >
                    <span className={styles.nodeIcon}>
                      <Icon size={17} aria-hidden='true' />
                    </span>
                    {label}
                    <span aria-hidden='true' className={styles.track} />
                  </button>
                )
              })}
            </div>
          ))}
        </figure>
      </div>
    </section>
  )
}

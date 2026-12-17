'use client'

import { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import {
  Menu,
  X,
  Rocket,
  GitCompareArrows,
  Braces,
  File,
  FileText,
  Code2,
  FolderOpen,
  ChevronRight,
  KeyRound,
} from 'lucide-react'
import { useHomeHref } from '@/hooks/use-home-href'
import { usePathname } from 'next/navigation'
import { isProjectsEnabled } from '@/lib/feature-flags'

type NavLink = {
  href: string
  label: string
  icon: React.ComponentType<{ size?: number; className?: string }>
}

const LANDING_LINKS = [
  { href: '#features', label: 'Tools' },
  { href: '#utility', label: 'Workflows' },
  ...(isProjectsEnabled
    ? [{ href: '#showcase', label: 'How Workspace works' }]
    : []),
]

const CREATE_LINKS: NavLink[] = [
  { href: '/editor', label: 'JSON Editor', icon: Braces },
  { href: '/editor/text', label: 'Text Editor', icon: File },
  { href: '/editor/markdown', label: 'Markdown Editor', icon: FileText },
  { href: '/editor/html', label: 'HTML Viewer', icon: Code2 },
  { href: '/diff', label: 'Diff Checker', icon: GitCompareArrows },
]

const COPYRIGHT_YEAR = 2026

export default function Navbar() {
  const [isOpen, setIsOpen] = useState(false)
  // Avoid SSR/client markup drift for the mobile drawer (and stale HMR class mismatches)
  const [mounted, setMounted] = useState(false)
  const sidebarRef = useRef<HTMLDivElement>(null)
  const homeHref = useHomeHref()
  const pathname = usePathname() ?? '/'

  useEffect(() => {
    setMounted(true)
  }, [])

  const handleSmoothScroll = (
    e: React.MouseEvent<HTMLAnchorElement>,
    href: string
  ) => {
    if (!href.startsWith('#')) {
      setIsOpen(false)
      return
    }

    e.preventDefault()
    const targetId = href.replace('#', '')
    const element = document.getElementById(targetId)

    if (element) {
      element.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      })
    }

    setIsOpen(false)
  }

  useEffect(() => {
    if (!isOpen) {
      document.body.style.overflow = ''
      return
    }
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prev
    }
  }, [isOpen])

  useEffect(() => {
    if (!isOpen) return

    function handleClickOutside(event: MouseEvent) {
      if (
        sidebarRef.current &&
        !sidebarRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false)
      }
    }

    function handleEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') setIsOpen(false)
    }

    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('keydown', handleEscape)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleEscape)
    }
  }, [isOpen])

  return (
    <header className='sticky top-0 z-50 w-full'>
      <div className='absolute inset-0 -z-10 border-b border-black/[0.06] bg-white/80 backdrop-blur-[10px]' />

      <div className='container mx-auto px-4 lg:px-8 h-16 flex items-center justify-between relative z-10'>
        <Link
          href={homeHref}
          className='flex items-center gap-2 relative z-50'
          aria-label='JsonRock home'
        >
          <Image
            src='/jsonrock-dark.svg'
            alt='JSONROCK'
            width={120}
            height={24}
            className='h-6 w-auto'
            priority
          />
        </Link>

        <nav className='hidden md:flex items-center gap-4 lg:gap-8'>
          {LANDING_LINKS.map((link) => (
            <a
              key={link.label}
              href={link.href}
              onClick={(e) => handleSmoothScroll(e, link.href)}
              className='text-sm font-semibold text-zinc-800 hover:text-cyan-500 transition-colors cursor-pointer'
            >
              {link.label}
            </a>
          ))}
        </nav>

        <div className='hidden md:flex items-center gap-3'>
          <Link
            href='/workspace'
            className='inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-zinc-800 border border-zinc-200 rounded-lg hover:bg-zinc-50 hover:border-zinc-300 transition-colors'
          >
            <FolderOpen size={16} className='shrink-0 opacity-80' />
            Workspace
          </Link>
          <Link
            href='/editor?view=formatter'
            className='px-5 py-2.5 bg-[#00B3B7] hover:bg-[#009ea1] text-white text-sm font-semibold rounded-lg transition-all hover:shadow-lg'
          >
            Open editor
          </Link>
        </div>

        <button
          type='button'
          className='md:hidden relative z-50 p-2 -mr-2 text-zinc-600 cursor-pointer'
          onClick={() => setIsOpen((open) => !open)}
          aria-label='Open menu'
          aria-expanded={isOpen}
          aria-controls='mobile-site-menu'
        >
          <Menu size={24} />
        </button>
      </div>

      {mounted && (
        <>
          <div
            className={`fixed inset-0 bg-black/50 backdrop-blur-sm z-[55] md:hidden transition-opacity duration-300 ${
              isOpen
                ? 'opacity-100 visible'
                : 'opacity-0 invisible pointer-events-none'
            }`}
            onClick={() => setIsOpen(false)}
            aria-hidden={!isOpen}
          />

          <div
            id='mobile-site-menu'
            ref={sidebarRef}
            className={`fixed top-0 left-0 h-[100dvh] w-[min(280px,85vw)] bg-white shadow-2xl z-[60] md:hidden transform transition-transform duration-300 ease-in-out flex flex-col ${
              isOpen ? 'translate-x-0' : '-translate-x-full'
            }`}
            role='dialog'
            aria-modal={isOpen || undefined}
            aria-hidden={!isOpen}
            inert={!isOpen}
            aria-label='Site menu'
          >
            <div className='flex items-center justify-between border-b border-zinc-100 px-5 py-4 shrink-0'>
              <Image
                src='/jsonrock-dark.svg'
                alt='JsonRock'
                width={120}
                height={24}
                className='h-6 w-auto'
              />
              <button
                type='button'
                onClick={() => setIsOpen(false)}
                className='rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 transition-colors cursor-pointer'
                aria-label='Close menu'
              >
                <X size={22} />
              </button>
            </div>

            <div className='flex-1 min-h-0 overflow-y-auto overscroll-contain'>
              <div className='px-4 pt-4'>
                <Link
                  href='/workspace'
                  onClick={() => setIsOpen(false)}
                  aria-current={
                    pathname.startsWith('/workspace') ? 'page' : undefined
                  }
                  className='flex items-center gap-3 rounded-xl border border-[#b8e8e7] bg-[#e8f8f7] px-3.5 py-3 text-[#006e70] no-underline transition-colors hover:bg-[#d9f4f2]'
                >
                  <span className='flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white text-[#009da1]'>
                    <FolderOpen size={20} />
                  </span>
                  <span className='min-w-0 flex-1'>
                    <span className='block text-sm font-bold'>Workspace</span>
                    <span className='block text-xs text-[#508080]'>
                      Your files and projects
                    </span>
                  </span>
                  <ChevronRight size={16} aria-hidden='true' />
                </Link>
              </div>
              <section className='px-3 pt-6 pb-4'>
                <p className='px-2 mb-2 text-[10px] font-semibold uppercase tracking-wider text-zinc-400'>
                  Editors & tools
                </p>
                <nav className='flex flex-col'>
                  {CREATE_LINKS.map((link) => {
                    const Icon = link.icon
                    return (
                      <Link
                        key={link.href}
                        href={link.href}
                        onClick={() => setIsOpen(false)}
                        aria-current={
                          pathname === link.href ? 'page' : undefined
                        }
                        className={`flex items-center gap-3 rounded-lg px-3 py-3 no-underline transition-colors cursor-pointer ${pathname === link.href ? 'bg-[#e8f8f7] font-semibold text-[#007e81]' : 'text-zinc-700 hover:bg-zinc-50 hover:text-[#008f93]'}`}
                      >
                        <Icon size={18} className='shrink-0 opacity-80' />
                        <span className='font-medium text-[15px]'>
                          {link.label}
                        </span>
                      </Link>
                    )
                  })}
                </nav>
              </section>
              <section className='border-t border-zinc-100 px-3 py-4'>
                <Link
                  href='/mcp'
                  onClick={() => setIsOpen(false)}
                  aria-current={pathname === '/mcp' ? 'page' : undefined}
                  className='flex items-center gap-3 rounded-lg px-3 py-3 text-zinc-700 no-underline hover:bg-zinc-50 hover:text-[#008f93]'
                >
                  <KeyRound size={18} className='shrink-0 opacity-80' />
                  <span className='text-[15px] font-medium'>MCP tokens</span>
                </Link>
              </section>
            </div>

            <div className='p-4 border-t border-zinc-200 bg-zinc-50 shrink-0 pb-[max(1rem,env(safe-area-inset-bottom))]'>
              <Link
                href='/editor?view=formatter'
                className='flex w-full items-center justify-center px-5 py-3 bg-[#00B3B7] hover:bg-[#009ea1] text-white text-sm font-semibold rounded-lg transition-all shadow-md active:scale-[0.98] mb-3 cursor-pointer'
                onClick={() => setIsOpen(false)}
              >
                <Rocket className='mr-2 h-4 w-4' />
                Open editor
              </Link>
              <p className='text-xs text-zinc-400 text-center'>
                © {COPYRIGHT_YEAR} JSON Rock Inc.
              </p>
            </div>
          </div>
        </>
      )}
    </header>
  )
}

'use client'

import {
  Braces,
  Code2,
  File,
  FileText,
  GitCompareArrows,
  LayoutGrid,
} from 'lucide-react'
import Link from 'next/link'
import type { ShareType } from '@/app/iterface'
import { draftUrl } from '@/lib/draft-navigation'
import { isProjectsEnabled } from '@/lib/feature-flags'
import HeaderLogo from '../components/editor/header/header-logo'
import { NewDocumentMenu } from '../components/editor/header/new-document-menu'
import { AccountMenu } from '../components/account-menu'
import { InvitesBellMenu } from '../components/invites/invites-bell-menu'

interface DiffHeaderProps {
  isSaving?: boolean
  onNavigate: (href: string) => void
}

const items = [
  { id: 'json', label: 'JSON', href: '/editor', icon: <Braces size={14} /> },
  { id: 'text', label: 'Text', href: '/editor/text', icon: <File size={14} /> },
  {
    id: 'markdown',
    label: 'Markdown',
    href: '/editor/markdown',
    icon: <FileText size={14} />,
  },
  {
    id: 'html',
    label: 'HTML',
    href: '/editor/html',
    icon: <Code2 size={14} />,
  },
  {
    id: 'diff',
    label: 'Diff checker',
    href: '/diff',
    icon: <GitCompareArrows size={14} />,
  },
]

export default function DiffHeader({ isSaving, onNavigate }: DiffHeaderProps) {
  return (
    <header
      data-testid='diff-header'
      className='relative z-10 flex min-h-[60px] shrink-0 flex-wrap items-center gap-x-2 gap-y-1 border-b border-[var(--jr-border)] bg-[var(--jr-surface)] px-3 py-2 lg:h-[60px] lg:flex-nowrap lg:gap-5 lg:px-5 lg:py-0'
    >
      <div className='shrink-0'>
        <HeaderLogo type='json' slug={null} isValid viewMode='formatter' />
      </div>
      <div className='flex h-7 min-w-0 flex-1 items-center border-l border-[var(--jr-border)] pl-3 text-sm font-semibold lg:flex-initial lg:pl-5'>
        Diff Checker
      </div>
      <span className='hidden flex-1 lg:block' />
      <div className='flex w-full shrink-0 items-center gap-2 lg:w-auto'>
        <div className='mr-auto lg:mr-0'>
          <NewDocumentMenu
            items={items}
            primaryId='diff'
            primaryActionId='json'
            onNavigate={(href) => {
              if (href !== '/diff') onNavigate(href)
            }}
            onCreateFile={async (item) => draftUrl(item.id as ShareType)}
            saveIntoProject={false}
            onSaveIntoProjectChange={() => {}}
          />
        </div>
        {isSaving && (
          <span className='animate-pulse text-xs text-[var(--jr-muted)]'>
            Saving…
          </span>
        )}
        <Link
          href='/workspace'
          aria-label='Workspace'
          title='Workspace — files and projects'
          className='inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--jr-border)] bg-[var(--jr-surface)] px-2.5 text-xs font-semibold text-[var(--jr-text)] no-underline hover:bg-[var(--jr-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jr-accent)]'
        >
          <LayoutGrid size={16} aria-hidden='true' />
          <span className='max-md:hidden'>Workspace</span>
        </Link>
        {isProjectsEnabled ? <InvitesBellMenu /> : null}
        <AccountMenu />
      </div>
    </header>
  )
}

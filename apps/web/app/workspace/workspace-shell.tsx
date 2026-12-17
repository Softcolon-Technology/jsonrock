'use client'

import { HardDrive, SquarePen } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useTheme } from 'next-themes'
import { useEffect, useState, type ReactNode } from 'react'
import { getEditorBasePath, isWorkspaceFileEditorPath } from '@/app/iterface'
import { AccountMenu } from '@/app/components/account-menu'
import { InviteProvider } from '@/app/components/invites/invite-provider'
import { cn } from '@/lib/utils'
import { FilesModal } from '@/app/components/editor/files-modal/files-modal'
import {
  clearLocalDocuments,
  deleteLocalDocumentBySlug,
  listLocalDocuments,
  updateLocalDocumentTitle,
  type LocalDocumentRecord,
} from '@/lib/local-docs'

const TABS = [
  {
    href: '/workspace',
    label: 'Workspace',
    match: (p: string) => p.startsWith('/workspace'),
  },
  {
    href: '/mcp',
    label: 'MCP',
    match: (p: string) => p === '/mcp' || p.startsWith('/mcp/'),
  },
]

export function WorkspaceShell({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? '/workspace'
  const router = useRouter()
  const { resolvedTheme } = useTheme()
  const [mounted, setMounted] = useState(false)
  const [deviceOpen, setDeviceOpen] = useState(false)
  const [deviceLoading, setDeviceLoading] = useState(false)
  const [deviceFiles, setDeviceFiles] = useState<LocalDocumentRecord[]>([])
  const [deviceError, setDeviceError] = useState<string | null>(null)
  useEffect(() => setMounted(true), [])
  const logoSrc =
    mounted && resolvedTheme === 'dark'
      ? '/jsonrock-light.svg'
      : '/jsonrock-dark.svg'

  // Project file editors have their own header — don't wrap with Workspace chrome.
  if (isWorkspaceFileEditorPath(pathname)) {
    return <InviteProvider>{children}</InviteProvider>
  }

  return (
    <InviteProvider>
      <div
        data-testid='workspace-shell'
        className='flex min-h-screen flex-col bg-[var(--jr-bg)] text-[14px] text-[var(--jr-text)]'
      >
        <header
          data-testid='workspace-topbar'
          className='sticky top-0 z-40 box-border flex h-[60px] flex-wrap items-center justify-between gap-6 border-b border-[var(--jr-border)] bg-[var(--jr-surface)] px-7 max-sm:h-auto max-sm:gap-3 max-sm:px-4 max-sm:py-2.5'
        >
          <div className='flex items-center gap-7 max-sm:gap-4'>
            <Link
              href='/workspace'
              aria-label='JsonRock home'
              className='flex items-center gap-2 no-underline'
            >
              <Image
                src='/jsonrock-loader.svg'
                alt=''
                width={24}
                height={24}
                className='h-6 w-6 sm:hidden'
              />
              <Image
                src={logoSrc}
                alt='JsonRock'
                width={120}
                height={24}
                className='hidden h-6 w-auto sm:block'
                priority
              />
            </Link>
            <nav aria-label='Workspace' className='flex items-center gap-1'>
              {TABS.map((tab) => {
                const active = tab.match(pathname)
                return (
                  <Link
                    key={tab.href}
                    href={tab.href}
                    aria-current={active ? 'page' : undefined}
                    data-testid={`workspace-tab-${tab.label.toLowerCase()}`}
                    className={cn(
                      'rounded-[10px] px-3 py-2 no-underline transition-colors',
                      active
                        ? 'bg-[var(--jr-hover)] font-semibold text-[var(--jr-text)]'
                        : 'font-medium text-[var(--jr-text-2)] hover:bg-[var(--jr-hover)]'
                    )}
                  >
                    {tab.label}
                  </Link>
                )
              })}
            </nav>
          </div>
          <div className='flex items-center gap-3 max-sm:gap-2'>
            <button
              type='button'
              onClick={() => {
                setDeviceOpen(true)
                setDeviceLoading(true)
                setDeviceError(null)
                void listLocalDocuments()
                  .then(setDeviceFiles)
                  .catch(() =>
                    setDeviceError(
                      'Could not load files on this device. Close and try again.'
                    )
                  )
                  .finally(() => setDeviceLoading(false))
              }}
              aria-label='Open files on this device'
              data-testid='workspace-device-files'
              className='inline-flex h-[38px] items-center gap-2 rounded-[10px] border border-[var(--jr-border)] bg-[var(--jr-surface)] px-3.5 font-semibold text-[var(--jr-text)] transition-colors hover:bg-[var(--jr-bg)]'
            >
              <HardDrive size={16} aria-hidden='true' />
              <span>This device</span>
            </button>
            <Link
              href='/editor'
              target='_blank'
              rel='noopener noreferrer'
              data-testid='workspace-open-editor'
              aria-label='Open editor'
              title='Open editor'
              className='inline-flex h-[38px] items-center gap-2 rounded-[10px] border border-[var(--jr-border)] bg-[var(--jr-surface)] px-3.5 font-semibold text-[var(--jr-text)] no-underline transition-colors hover:bg-[var(--jr-bg)]'
            >
              <SquarePen size={16} />
              <span className='max-sm:hidden'>Open editor</span>
            </Link>
            <AccountMenu className='flex items-center' />
          </div>
        </header>
        {deviceError && (
          <p role='alert' className='mx-7 text-sm text-red-600'>
            {deviceError}
          </p>
        )}
        <div className='flex-1'>{children}</div>
        <FilesModal
          deviceOnly
          isOpen={deviceOpen}
          onClose={() => setDeviceOpen(false)}
          documents={deviceFiles}
          activeSlug={null}
          isLoading={deviceLoading}
          onOpenDocument={(file) => {
            setDeviceOpen(false)
            router.push(
              `${getEditorBasePath(file.type)}/${encodeURIComponent(file.slug)}?device=1${file.type === 'json' ? `&view=${encodeURIComponent(file.mode)}` : ''}`
            )
          }}
          onDeleteDocument={async (slug) => {
            await deleteLocalDocumentBySlug(slug)
            setDeviceFiles((files) =>
              files.filter((file) => file.slug !== slug)
            )
          }}
          onClearAll={async () => {
            await clearLocalDocuments()
            setDeviceFiles([])
          }}
          onRenameDocument={async (slug, title) => {
            const updated = await updateLocalDocumentTitle(slug, title)
            if (updated)
              setDeviceFiles((files) =>
                files.map((file) => (file.slug === slug ? updated : file))
              )
            return updated
          }}
        />
      </div>
    </InviteProvider>
  )
}

'use client'

import { useAuth, useClerk, useSessionList, useUser } from '@clerk/nextjs'
import {
  Home,
  KeyRound,
  LayoutGrid,
  LogOut,
  Moon,
  Settings,
  Sun,
  UserRound,
} from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useTheme } from 'next-themes'
import { useEffect, useState } from 'react'
import { FaGithub } from 'react-icons/fa6'
import { useHomeHref } from '@/hooks/use-home-href'
import { signedInHomePath } from '@/lib/home'
import { DropdownMenu } from './ui/dropdown-menu'
import { ConfirmDialog } from './ui/confirm-dialog'
import { useSignOutTransition } from './sign-out-provider'

const GITHUB_URL = 'https://github.com/Softcolon-Technology/jsonrock'

export interface AccountMenuProps {
  className?: string
  onGoHome?: () => void
}

export function AccountMenu({ className, onGoHome }: AccountMenuProps) {
  const router = useRouter()
  const homeHref = useHomeHref()
  const { user } = useUser()
  const { sessionId } = useAuth()
  const { sessions, setActive } = useSessionList()
  const { openUserProfile } = useClerk()
  const { signOut } = useSignOutTransition()
  const { setTheme, resolvedTheme } = useTheme()
  const [mounted, setMounted] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [signingOut, setSigningOut] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setMounted(true)
  }, [])
  if (!mounted || !user)
    return <div data-testid='jr-avatar' className={className} />

  const darkMode = resolvedTheme === 'dark'
  const name =
    user.fullName ||
    user.username ||
    user.primaryEmailAddress?.emailAddress ||
    'Account'
  const email = user.primaryEmailAddress?.emailAddress

  return (
    <div data-testid='jr-avatar' className={className}>
      <DropdownMenu
        menuTestId='account-menu'
        menuClassName='w-[260px] max-w-[calc(100vw-16px)]'
        renderTrigger={(props) => (
          <button
            {...props}
            type='button'
            aria-label='Open account menu'
            className='flex h-9 w-9 items-center justify-center overflow-hidden rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jr-accent)]'
          >
            {user.imageUrl ? (
              <img
                src={user.imageUrl}
                alt=''
                className='h-full w-full object-cover'
                referrerPolicy='no-referrer'
              />
            ) : (
              <UserRound size={20} />
            )}
          </button>
        )}
        items={[
          {
            key: 'account',
            label: (
              <span className='flex min-w-0 flex-col'>
                <span className='truncate font-semibold'>{name}</span>
                {email && (
                  <span className='truncate text-xs font-normal text-[var(--jr-muted)]'>
                    {email}
                  </span>
                )}
              </span>
            ),
            icon: <UserRound size={16} />,
            onSelect: () => openUserProfile(),
          },
          {
            key: 'manage',
            label: 'Manage account',
            icon: <Settings size={16} />,
            onSelect: () => openUserProfile(),
          },
          ...(sessions ?? [])
            .filter((session) => session.id !== sessionId)
            .map((session) => ({
              key: `session-${session.id}`,
              label: `Switch to ${session.user?.fullName || session.user?.primaryEmailAddress?.emailAddress || 'account'}`,
              icon: <UserRound size={16} />,
              onSelect: () => {
                void setActive?.({ session: session.id })
              },
            })),
          {
            key: 'workspace',
            label: 'Workspace',
            icon: <LayoutGrid size={16} />,
            onSelect: () => router.push('/workspace'),
          },
          {
            key: 'mcp',
            label: 'MCP tokens',
            icon: <KeyRound size={16} />,
            onSelect: () => router.push('/mcp'),
          },
          {
            key: 'theme',
            label: darkMode ? 'Light theme' : 'Dark theme',
            icon: darkMode ? <Sun size={16} /> : <Moon size={16} />,
            onSelect: () => {
              const next = darkMode ? 'light' : 'dark'
              setTheme(next)
              document.documentElement.classList.toggle('dark', next === 'dark')
            },
          },
          {
            key: 'github',
            label: 'View source on GitHub',
            icon: <FaGithub size={16} />,
            onSelect: () =>
              window.open(GITHUB_URL, '_blank', 'noopener,noreferrer'),
          },
          {
            key: 'home',
            label: 'Home',
            icon: <Home size={16} />,
            onSelect: () =>
              onGoHome
                ? onGoHome()
                : router.push(homeHref || signedInHomePath()),
          },
          {
            key: 'signout',
            label: 'Sign out',
            icon: <LogOut size={16} />,
            onSelect: () => {
              setError(null)
              setConfirmOpen(true)
            },
            testId: 'account-sign-out',
          },
        ]}
      />
      <ConfirmDialog
        open={confirmOpen}
        title='Sign out?'
        description='Are you sure you want to sign out of your account?'
        confirmLabel='Sign out'
        confirmClassName='h-[38px] rounded-[10px] px-4 text-sm'
        busy={signingOut}
        testId='sign-out-dialog'
        onCancel={() => {
          setConfirmOpen(false)
          setError(null)
        }}
        onConfirm={() => {
          setSigningOut(true)
          setError(null)
          void signOut(sessionId).catch(() => {
            setError('Could not sign out. Please try again.')
            setSigningOut(false)
          })
        }}
      >
        {error && (
          <p role='alert' className='m-0 text-sm text-[var(--jr-danger)]'>
            {error}
          </p>
        )}
      </ConfirmDialog>
    </div>
  )
}

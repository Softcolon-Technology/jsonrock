'use client'

import { useClerk } from '@clerk/nextjs'
import { usePathname, useRouter } from 'next/navigation'
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react'
import { JsonRockLoader } from './Loader'

const SignOutContext = createContext<{
  signOut: (sessionId?: string | null) => Promise<void>
} | null>(null)

export function SignOutProvider({ children }: { children: ReactNode }) {
  const clerk = useClerk()
  const router = useRouter()
  const pathname = usePathname()
  const [status, setStatus] = useState<'idle' | 'signing-out' | 'redirecting'>(
    'idle'
  )

  const signOut = useCallback(
    async (sessionId?: string | null) => {
      setStatus('signing-out')
      try {
        await clerk.signOut({ sessionId: sessionId || undefined })
        setStatus('redirecting')
        router.replace('/')
      } catch (error) {
        setStatus('idle')
        throw error
      }
    },
    [clerk, router]
  )

  useEffect(() => {
    if (status !== 'redirecting' || pathname !== '/') return
    const timer = window.setTimeout(() => setStatus('idle'), 300)
    return () => window.clearTimeout(timer)
  }, [status, pathname])

  return (
    <SignOutContext.Provider value={{ signOut }}>
      {children}
      {status !== 'idle' && (
        <div
          role='status'
          aria-live='polite'
          className='fixed inset-0 z-[250] flex flex-col items-center justify-center gap-4 bg-[var(--jr-bg)] text-[var(--jr-text)]'
        >
          <JsonRockLoader className='h-14 w-14' />
          <span className='text-sm font-semibold'>
            Signing you out… See you again soon!
          </span>
        </div>
      )}
    </SignOutContext.Provider>
  )
}

export function useSignOutTransition() {
  const context = useContext(SignOutContext)
  if (!context) throw new Error('SignOutProvider is missing')
  return context
}

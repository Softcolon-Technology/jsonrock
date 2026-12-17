import type { Metadata } from 'next'
import { SignIn } from '@clerk/nextjs'
import { auth } from '@clerk/nextjs/server'
import Image from 'next/image'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { Suspense } from 'react'
import { safeReturnBackUrl } from '@/lib/auth-navigation'
import { EmailValidation } from './email-validation'

export const metadata: Metadata = {
  title: 'Sign in',
  description: 'Sign in to access your JsonRock workspace.',
  robots: { index: false, follow: false },
}

interface Props {
  searchParams: Promise<{ redirect_url?: string | string[] }>
}

export default async function SignInPage({ searchParams }: Props) {
  const params = await searchParams
  const returnBackUrl = safeReturnBackUrl(params.redirect_url)
  const { userId } = await auth()

  if (userId) redirect(returnBackUrl)

  return (
    <main className='relative min-h-screen overflow-x-clip bg-[var(--jr-bg)] px-4 pb-6 pt-2 sm:px-6 sm:pt-4 lg:px-8 lg:py-8'>
      <div
        aria-hidden='true'
        className='pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(0,179,183,0.12),transparent_32%),radial-gradient(circle_at_bottom_right,rgba(15,23,42,0.06),transparent_36%)]'
      />
      <div className='relative mx-auto flex min-h-[calc(100dvh-2rem)] w-full max-w-6xl flex-col lg:min-h-[calc(100vh-4rem)]'>
        <header
          className='sticky top-0 z-40 -mx-4 flex items-center justify-between gap-4 bg-[var(--jr-bg)] px-4 py-3 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8'
          style={{
            backgroundImage:
              'radial-gradient(circle at top left, rgba(0,179,183,0.12), transparent 32%), radial-gradient(circle at bottom right, rgba(15,23,42,0.06), transparent 36%)',
            backgroundAttachment: 'fixed',
          }}
        >
          <Link href='/' aria-label='JsonRock home'>
            <Image
              src='/jsonrock-dark.svg'
              alt='JSONROCK'
              width={132}
              height={27}
              priority
              className='h-auto w-[132px]'
            />
          </Link>
          <Link
            href='/'
            className='rounded-lg px-3 py-2 text-sm font-semibold text-[var(--jr-text-2)] transition-colors hover:bg-[var(--jr-hover)] hover:text-[var(--jr-text)]'
          >
            Back to JsonRock
          </Link>
        </header>

        <div className='flex flex-1 items-start justify-center py-5 sm:py-8 lg:items-center lg:py-10'>
          <div className='grid w-full max-w-[520px] min-w-0 overflow-hidden rounded-2xl border border-[var(--jr-border)] bg-[var(--jr-surface)] lg:max-w-[960px] lg:rounded-3xl lg:grid-cols-[0.9fr_1.1fr]'>
            <section className='flex flex-col justify-between gap-5 bg-[var(--jr-code-bg)] px-5 py-6 text-[var(--jr-code-text)] sm:px-8 sm:py-7 lg:gap-10 lg:p-10'>
              <div>
                <p className='mb-2 text-[10px] font-bold uppercase tracking-[0.18em] text-[#5ed4d7] lg:mb-4 lg:text-xs'>
                  Your JsonRock workspace
                </p>
                <h1 className='max-w-md text-xl font-bold leading-tight tracking-[-0.03em] sm:text-2xl lg:text-4xl'>
                  Pick up where you left off.
                </h1>
                <p className='mt-2 hidden max-w-md text-sm leading-5 text-slate-300 sm:block lg:mt-4 lg:text-base lg:leading-6'>
                  Sign in to open your projects, sync files across devices, and
                  collaborate with your team.
                </p>
              </div>

              <div className='hidden space-y-3 text-sm text-slate-300 lg:block'>
                <p className='flex items-center gap-3'>
                  <span className='h-1.5 w-1.5 rounded-full bg-[#5ed4d7]' />
                  Your destination is saved automatically
                </p>
                <p className='flex items-center gap-3'>
                  <span className='h-1.5 w-1.5 rounded-full bg-[#5ed4d7]' />
                  You will return to the page you requested
                </p>
              </div>
            </section>

            <section className='flex min-w-0 items-center justify-center px-4 py-6 sm:px-8 sm:py-8 lg:min-h-[560px] lg:p-10'>
              <Suspense fallback={<SignInSkeleton />}>
                <EmailValidation>
                  <SignIn
                    path='/sign-in'
                    routing='path'
                    withSignUp
                    fallbackRedirectUrl={returnBackUrl}
                    signUpFallbackRedirectUrl={returnBackUrl}
                    appearance={{
                      variables: {
                        colorPrimary: '#00b3b7',
                        borderRadius: '0.75rem',
                      },
                      elements: {
                        rootBox: '!w-full !min-w-0 !max-w-[400px]',
                        cardBox:
                          '!w-full !min-w-0 !max-w-full !overflow-visible !shadow-none',
                        card: '!m-0 !w-full !min-w-0 !max-w-full !shadow-none !border-0 !bg-transparent !px-0',
                        headerTitle:
                          'text-[var(--jr-text)] font-bold tracking-tight',
                        headerSubtitle: 'text-[var(--jr-muted)]',
                        socialButtonsBlockButton:
                          'border-[var(--jr-border)] hover:bg-[var(--jr-hover)]',
                        formButtonPrimary:
                          'bg-[var(--jr-accent)] hover:bg-[var(--jr-accent-hover)] disabled:cursor-not-allowed disabled:opacity-50',
                        footerActionLink:
                          'text-[var(--jr-accent-hover)] hover:text-[var(--jr-accent)]',
                        formFieldInput:
                          'border-[var(--jr-border)] focus:border-[var(--jr-accent)] focus:ring-[var(--jr-accent)]',
                      },
                    }}
                  />
                </EmailValidation>
              </Suspense>
            </section>
          </div>
        </div>

        <p className='text-center text-xs text-[var(--jr-muted)]'>
          By continuing, you agree to our{' '}
          <Link className='underline hover:text-[var(--jr-text)]' href='/terms'>
            Terms
          </Link>{' '}
          and{' '}
          <Link
            className='underline hover:text-[var(--jr-text)]'
            href='/privacy-policy'
          >
            Privacy Policy
          </Link>
          .
        </p>
      </div>
    </main>
  )
}

function SignInSkeleton() {
  return (
    <div
      aria-label='Loading sign in'
      className='w-full max-w-sm animate-pulse space-y-5'
    >
      <div className='mx-auto h-7 w-36 rounded bg-[var(--jr-hover)]' />
      <div className='mx-auto h-4 w-56 rounded bg-[var(--jr-hover)]' />
      <div className='h-11 rounded-lg bg-[var(--jr-hover)]' />
      <div className='h-11 rounded-lg bg-[var(--jr-hover)]' />
    </div>
  )
}

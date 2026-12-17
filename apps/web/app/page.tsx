import type { Metadata } from 'next'
import { auth } from '@clerk/nextjs/server'
import { redirect } from 'next/navigation'
import LandingPage from './landing-page'
import { isProjectsEnabled } from '@/lib/feature-flags'
import { signedInHomePath } from '@/lib/home'

export const metadata: Metadata = {
  alternates: {
    canonical: 'https://jsonrock.com',
  },
  title: 'Format, Visualize & Compare JSON',
  description:
    'Format and validate JSON, explore data in Graph and Tree views, and compare changes in JsonRock.',
  keywords: [
    'JSON visualizer',
    'JSON formatter',
    'JSON validator',
    'debug JSON',
    'developer tools',
    'data visualization',
  ],
  openGraph: {
    title: 'JsonRock | Format, Visualize & Compare JSON',
    description:
      'Format and validate JSON, explore data in Graph and Tree views, and compare changes in JsonRock.',
    url: 'https://jsonrock.com',
    siteName: 'JsonRock',
    images: [
      {
        url: '/landing/social-preview.png',
        width: 1200,
        height: 630,
        alt: 'JsonRock landing page with a Markdown editor and live preview',
      },
    ],
    locale: 'en_US',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'JsonRock | Format, Visualize & Compare JSON',
    description:
      'Format and validate JSON, explore data in Graph and Tree views, and compare changes in JsonRock.',
    images: ['/landing/social-preview.png'],
  },
}

export default async function Home() {
  if (isProjectsEnabled) {
    const { userId } = await auth()
    if (userId) redirect(signedInHomePath())
  }
  return <LandingPage />
}

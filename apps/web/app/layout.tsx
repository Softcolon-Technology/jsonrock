import type { Metadata } from 'next'
import { Geist, Geist_Mono, Space_Grotesk } from 'next/font/google'
import './globals.css'
import { ThemeProvider } from './components/theme-provider'
import { FeatureAnnouncementModal } from './components/FeatureAnnouncementModal'
import ScrollToTop from '@/components/scroll-to-top'
import { ClerkProvider } from '@clerk/nextjs'
import { MarketingThirdPartyScripts } from './components/marketing-third-party-scripts'
import { SignOutProvider } from './components/sign-out-provider'

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
})

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
})

const spaceGrotesk = Space_Grotesk({
  variable: '--font-space-grotesk',
  subsets: ['latin'],
})

export const metadata: Metadata = {
  metadataBase: new URL('https://jsonrock.com'),
  title: {
    default: 'JsonRock',
    template: '%s | JsonRock',
  },
  description:
    'Visualize, Format, Validate and Share your JSON data instantly. Features include Graph View, Tree View, and secure sharing.',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <ClerkProvider
      publishableKey={process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY}
      signInUrl='/sign-in'
      signInFallbackRedirectUrl='/workspace'
      signUpFallbackRedirectUrl='/workspace'
    >
      <html lang='en' suppressHydrationWarning>
        <head>
          <meta
            name='google-adsense-account'
            content='ca-pub-3686223382827680'
          />
        </head>
        <body
          className={`${geistSans.variable} ${geistMono.variable} ${spaceGrotesk.variable} antialiased`}
        >
          <ThemeProvider
            attribute='class'
            defaultTheme='light'
            enableSystem={false}
            disableTransitionOnChange
          >
            <MarketingThirdPartyScripts />
            <script
              type='application/ld+json'
              dangerouslySetInnerHTML={{
                __html: JSON.stringify({
                  '@context': 'https://schema.org',
                  '@type': 'WebApplication',
                  name: 'JsonRock',
                  url: 'https://jsonrock.com',
                  description:
                    'Visualize, format, validate and share JSON data instantly with graph view, tree view, and secure sharing.',
                  applicationCategory: 'DeveloperApplication',
                  operatingSystem: 'Any',
                  offers: {
                    '@type': 'Offer',
                    price: '0',
                    priceCurrency: 'USD',
                  },
                  creator: {
                    '@type': 'Organization',
                    name: 'Softcolon',
                    url: 'https://www.softcolon.com',
                  },
                }),
              }}
            />
            <script
              type='application/ld+json'
              dangerouslySetInnerHTML={{
                __html: JSON.stringify({
                  '@context': 'https://schema.org',
                  '@type': 'Organization',
                  name: 'Softcolon',
                  url: 'https://www.softcolon.com',
                  logo: 'https://jsonrock.com/jsonrock-dark.svg',
                  sameAs: [
                    'https://www.instagram.com/softcolon/',
                    'https://www.linkedin.com/company/softcolon/',
                  ],
                }),
              }}
            />
            <SignOutProvider>
              {children}
              <FeatureAnnouncementModal />
              <ScrollToTop />
            </SignOutProvider>
          </ThemeProvider>
        </body>
      </html>
    </ClerkProvider>
  )
}

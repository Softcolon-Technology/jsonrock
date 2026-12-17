'use client'

import { useLayoutEffect } from 'react'
import { usePathname } from 'next/navigation'
import Script from 'next/script'

const MARKETING_ROUTES = new Set(['/', '/privacy-policy', '/terms'])

declare global {
  interface Window {
    dataLayer?: unknown[]
    gtag?: (...args: unknown[]) => void
  }
}

export function MarketingThirdPartyScripts() {
  const pathname = usePathname()
  const measurementId = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID
  const isMarketingRoute = MARKETING_ROUTES.has(pathname)

  useLayoutEffect(() => {
    if (measurementId) {
      Object.assign(window, {
        [`ga-disable-${measurementId}`]: !isMarketingRoute,
      })
    }
    if (!isMarketingRoute || !measurementId || !window.gtag) return
    window.gtag('event', 'page_view', {
      page_location: `${window.location.origin}${pathname}`,
      page_path: pathname,
      page_title: document.title,
    })
  }, [isMarketingRoute, measurementId, pathname])

  if (!isMarketingRoute) return null

  return (
    <>
      <Script
        async
        src='https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-3686223382827680'
        crossOrigin='anonymous'
        strategy='afterInteractive'
      />
      {measurementId && (
        <>
          <Script
            async
            src={`https://www.googletagmanager.com/gtag/js?id=${measurementId}`}
            strategy='afterInteractive'
          />
          <Script id='google-analytics' strategy='afterInteractive'>
            {`
              window.dataLayer = window.dataLayer || [];
              function gtag(){dataLayer.push(arguments);}
              window.gtag = gtag;
              gtag('js', new Date());
              const route = window.location.pathname;
              const marketing = ['/', '/privacy-policy', '/terms'].includes(route);
              window['ga-disable-${measurementId}'] = !marketing;
              gtag('config', '${measurementId}', {
                send_page_view: false,
                allow_google_signals: false,
                page_location: window.location.origin + (marketing ? route : '/'),
                page_referrer: '',
                ignore_referrer: true
              });
            `}
          </Script>
        </>
      )}
    </>
  )
}

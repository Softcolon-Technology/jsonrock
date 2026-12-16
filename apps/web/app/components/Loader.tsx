'use client'

import React, { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'

export const JsonRockLoader = ({
  className = 'w-12 h-12',
}: {
  className?: string
}) => {
  return (
    <img
      src='/jsonrock-loader.svg'
      alt='Loading...'
      className={`animate-spin ${className}`}
      style={{ animationDuration: '1.5s' }}
    />
  )
}

export const FullScreenLoader = () => {
  return (
    <div
      role='status'
      aria-live='polite'
      aria-label='Loading document'
      className='fixed inset-0 z-[100] flex h-dvh w-full flex-col items-center justify-center gap-4 bg-gray-50/95 backdrop-blur-md dark:bg-zinc-950/95'
    >
      <JsonRockLoader className='h-14 w-14' />
      <span className='text-sm font-medium text-zinc-600 dark:text-zinc-300'>
        Loading document…
      </span>
    </div>
  )
}

export const PortalFullScreenLoader = ({
  label = 'Loading document',
  showLabel = false,
}: { label?: string; showLabel?: boolean } = {}) => {
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  if (!mounted) return null

  return createPortal(
    <div
      role='status'
      aria-live='polite'
      aria-label={label}
      className='fixed inset-0 z-[200] flex flex-col items-center justify-center gap-3 bg-white/60 backdrop-blur-[2px] dark:bg-zinc-950/60'
    >
      <JsonRockLoader />
      {showLabel && (
        <span className='rounded-lg bg-[var(--jr-surface)] px-3 py-2 text-sm font-semibold text-[var(--jr-text)] shadow-sm'>
          {label}
        </span>
      )}
    </div>,
    document.body
  )
}

'use client'

import { useEffect, useRef, type ReactNode } from 'react'

/** Keep Clerk's email step disabled until its required email input is valid. */
export function EmailValidation({ children }: { children: ReactNode }) {
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    const update = () => {
      for (const form of container.querySelectorAll<HTMLFormElement>('form')) {
        const input = form.querySelector<HTMLInputElement>(
          'input[name="identifier"][inputmode="email"]'
        )
        const button = form.querySelector<HTMLButtonElement>(
          '.cl-formButtonPrimary'
        )
        if (!button) continue
        const isEmailStep = input && !input.closest('[aria-hidden="true"]')
        const email = input?.value.trim() ?? ''
        const valid = Boolean(
          isEmailStep &&
          email &&
          /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) &&
          input?.checkValidity()
        )
        if (isEmailStep && !valid) {
          if (!button.disabled) {
            button.dataset.jsonrockEmailValidation = 'true'
            button.disabled = true
          }
        } else if (button.dataset.jsonrockEmailValidation === 'true') {
          delete button.dataset.jsonrockEmailValidation
          button.disabled = false
        }
      }
    }

    const observer = new MutationObserver(update)
    observer.observe(container, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['disabled', 'aria-hidden'],
    })
    container.addEventListener('input', update)
    container.addEventListener('change', update)
    update()
    return () => {
      observer.disconnect()
      container.removeEventListener('input', update)
      container.removeEventListener('change', update)
      for (const button of container.querySelectorAll<HTMLButtonElement>(
        '[data-jsonrock-email-validation="true"]'
      )) {
        delete button.dataset.jsonrockEmailValidation
        button.disabled = false
      }
    }
  }, [])

  return (
    <div
      ref={containerRef}
      className='jr-sign-in-form w-full min-w-0 max-w-[400px]'
    >
      {children}
    </div>
  )
}

/**
 * "Delen" in the top bar: the link item closes the panel at once and toasts only what the
 * clipboard answered.
 */
import { afterEach, describe, expect, it } from 'vitest'
import './shell'
import type { LintjeShell } from './shell'
import type { ShellData } from '../../../types'

const DATA: ShellData = {
  name: 'Transcriptie',
  navigation: [{ label: 'Opnames', href: '/opnames', active: true }],
  share: true,
}

afterEach(() => {
  document.body.innerHTML = ''
})

function clipboard(writeText?: (text: string) => Promise<void>): void {
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: writeText ? { writeText } : undefined,
  })
}

async function copyLink(): Promise<LintjeShell> {
  const element = document.createElement('lintje-shell')
  element.data = DATA
  document.body.append(element)
  await element.updateComplete
  element.shareOpen = true
  await element.updateComplete
  element.shadowRoot!.querySelector<HTMLElement>('.lintje-share__item')!.click()
  await new Promise((resolve) => setTimeout(resolve, 0))
  await element.updateComplete
  return element
}

describe('lintje-shell share link', () => {
  it('copies the address, closes the panel and says the link is copied', async () => {
    const written: string[] = []
    clipboard(async (text) => void written.push(text))
    const element = await copyLink()
    expect(written).toEqual([window.location.href])
    expect(element.shareOpen).toBe(false)
    expect(element.toast).toBe('Link naar deze weergave gekopieerd')
    expect(element.toastKind).toBe('ok')
  })

  it('without a clipboard: closes the panel and says the copy failed', async () => {
    clipboard()
    const element = await copyLink()
    expect(element.shareOpen).toBe(false)
    expect(element.toast).toBe('Kopiëren is niet gelukt')
    expect(element.toastKind).toBe('error')
  })

  it('a refused copy says it failed', async () => {
    clipboard(() => Promise.reject(new Error('denied')))
    const element = await copyLink()
    expect(element.toast).toBe('Kopiëren is niet gelukt')
    expect(element.toastKind).toBe('error')
  })
})

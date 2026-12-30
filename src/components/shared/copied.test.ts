import { afterEach, describe, expect, it, vi } from 'vitest'
import { CopyFeedback, copyImage, copyText } from './copied'

function clipboard(value: Partial<Clipboard> | undefined): void {
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value })
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('copyText', () => {
  it('writes the text and resolves', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    clipboard({ writeText })
    await expect(copyText('regel')).resolves.toBeUndefined()
    expect(writeText).toHaveBeenCalledWith('regel')
  })

  it('rejects when the page has no clipboard', async () => {
    clipboard(undefined)
    await expect(copyText('regel')).rejects.toThrow()
  })

  it('rejects when the browser refuses', async () => {
    clipboard({ writeText: () => Promise.reject(new Error('denied')) })
    await expect(copyText('regel')).rejects.toThrow('denied')
  })
})

describe('copyImage', () => {
  it('writes one PNG item, made at once from the image', async () => {
    const write = vi.fn().mockResolvedValue(undefined)
    clipboard({ write })
    vi.stubGlobal(
      'ClipboardItem',
      class {
        constructor(readonly items: Record<string, Promise<Blob>>) {}
      },
    )
    const blob = new Blob(['png'], { type: 'image/png' })
    await copyImage(() => Promise.resolve(blob))
    const [[[item]]] = write.mock.calls as [[{ items: Record<string, Promise<Blob>> }[]]]
    expect(Object.keys(item.items)).toEqual(['image/png'])
    await expect(item.items['image/png']).resolves.toBe(blob)
  })

  it('rejects without a clipboard, and never asks for the image', async () => {
    clipboard(undefined)
    const image = vi.fn(() => Promise.resolve(new Blob()))
    await expect(copyImage(image)).rejects.toThrow()
    expect(image).not.toHaveBeenCalled()
  })

  it('rejects when the browser has no ClipboardItem', async () => {
    clipboard({ write: vi.fn() })
    vi.stubGlobal('ClipboardItem', undefined)
    await expect(copyImage(() => Promise.resolve(new Blob()))).rejects.toThrow()
  })
})

it('stops saying "gekopieerd" when the element leaves the page', () => {
  const host = {
    copied: false,
    failed: false,
    addController: () => {},
    removeController: () => {},
    requestUpdate: () => {},
    updateComplete: Promise.resolve(true),
  }
  const feedback = new CopyFeedback(host)
  feedback.confirm('Link gekopieerd')
  expect(host.copied).toBe(true)
  feedback.hostDisconnected()
  expect(host.copied).toBe(false)
  expect(feedback.text).toBe('')
})

/**
 * The tests (`npm test`), in two projects.
 *
 * `unit` — every `*.test.ts` under `src/`, in `happy-dom`: what is tested there is the
 * arithmetic — the query, the dirty set, the key diff — and a document with elements is enough
 * for that. The files a worker runs share one window (`src/bundle/unit-setup.ts` clears the page
 * between them); `unit-window` gives the few files that need a fresh page or module registry a
 * window of their own. `npm run test:unit` runs both.
 *
 * `browser` — every `*.browser.test.ts` under `src/`, in a real browser (Vitest's browser mode,
 * driven by Playwright): what needs layout, focus, a pointer or the computed colours. Behaviour
 * that elements share has one contract in `src/bundle/contracts/`, a table of every element
 * that uses it; a component's own file covers only a mechanism it owns. The source
 * is served as it stands, so there is no build and no server to start. `npm run test:browser`
 * runs it in Chromium; `npm run test:browser:all` adds WebKit. The browsers come from
 * `npx playwright install chromium webkit`.
 */
import { fileURLToPath } from 'node:url'
import { playwright } from '@vitest/browser-playwright'
import { defineConfig } from 'vitest/config'
import type { BrowserCommand } from 'vitest/node'

type Engine = 'chromium' | 'firefox' | 'webkit'

/** Lays the page out as it goes to paper, or back to the screen (`print.browser.test.ts`). */
const emulatePrint: BrowserCommand<[on: boolean]> = async ({ page }, on) => {
  await page.emulateMedia({ media: on ? 'print' : 'screen' })
}

/** Parks the pointer outside the page, so nothing under it looks hovered (`styleguide/suite.ts`). */
const parkPointer: BrowserCommand<[]> = async ({ page }) => {
  await page.mouse.move(-1, -1)
}

const note: BrowserCommand<[text: string]> = async (_context, text) => {
  console.log('NOTE', new Date().toISOString().slice(11, 23), text)
}
const poke: BrowserCommand<[how: string]> = async ({ page }, how) => {
  try {
    if (how === 'mouse') await page.mouse.move(20, 20)
    if (how === 'screenshot') await page.screenshot({ timeout: 4000 })
    if (how === 'media') await page.emulateMedia({ colorScheme: 'dark' })
    if (how === 'front') await page.bringToFront()
    if (how === 'viewport') await page.setViewportSize({ width: 1300, height: 800 })
    return 'ok'
  } catch (error) {
    return String(error).slice(0, 120)
  }
}

/** Forced colours, as a contrast theme of Windows sets them, or back. */
const emulateForcedColors: BrowserCommand<[on: boolean]> = async ({ page }, on) => {
  await page.emulateMedia({ forcedColors: on ? 'active' : 'none' })
}

const engines = (process.env.LINTJE_BROWSERS ?? 'chromium').split(',') as Engine[]

const unit = {
  environment: 'happy-dom',
  // A link the page does not take over is followed: here that only sets the URL.
  environmentOptions: {
    happyDOM: { settings: { navigation: { disableMainFrameNavigation: true } } },
  },
}

/**
 * The files that need a window of their own: one looks at the registry of a page that loaded
 * nothing else, one mocks a module (`vi.mock`), which a module the cache already holds skips.
 */
const FRESH_WINDOW = [
  'src/bundle/forms.test.ts',
  'src/components/charts/chart/chart.test.ts',
  'src/components/map/map/map.test.ts',
]

/**
 * One browser project per group of engines that run their files alike: Firefox one file at a
 * time, the others side by side. A group sets its own worker count, so each takes its own
 * `groupOrder`; one run can then name all three engines (`LINTJE_BROWSERS=chromium,webkit,firefox`).
 */
const browserGroups = [
  engines.filter((browser) => browser !== 'firefox'),
  engines.filter((browser) => browser === 'firefox'),
].filter((group) => group.length > 0)

// The first group keeps the plain name, so a run of one engine reads as before.
const browserProject = (group: Engine[], index: number) => ({
  extends: true,
  resolve: {
    // The style guide's specimens import the built bundle; here that is the source, so a
    // specimen and the test share one module and one icon source.
    alias: [
      {
        find: /^.*\/dist-elements\/lintje\.js$/,
        replacement: fileURLToPath(new URL('./src/bundle/index.ts', import.meta.url)),
      },
      {
        find: /^.*\/dist-elements\/core\.js$/,
        replacement: fileURLToPath(new URL('./src/bundle/core.ts', import.meta.url)),
      },
    ],
  },
  test: {
    name: index === 0 ? 'browser' : `browser-${index + 1}`,
    include: ['src/**/*.browser.test.ts'],
    setupFiles: ['src/bundle/browser-setup.ts'],
    // A page mostly waits for a frame, so more pages than cores: CI has four.
    testTimeout: 60000, maxWorkers: 6,
    // The worker count is set per group, so a project that takes its own count runs alone.
    sequence: { groupOrder: index + 1 },
    browser: {
      enabled: true,
      provider: playwright({
        // Nothing moves, so what a test measures does not depend on when it looks.
        contextOptions: { reducedMotion: 'reduce' },
        // Nothing leaves the machine: a request to another host ends at a closed port.
        launchOptions: {
          proxy: { server: 'http://127.0.0.1:9', bypass: 'localhost,127.0.0.1' },
        },
      }),
      headless: true,
      // A failed test writes no picture into `src/`.
      screenshotFailures: false,
      viewport: { width: 1440, height: 900 },
      commands: { emulatePrint, emulateForcedColors, parkPointer, note, poke },
      // WebKit on the Linux runner of the CI misses a one-second poll now and then (a viewport
      // that has not flipped yet, a toast's close button not drawn yet); on macOS it never
      // does. One more try separates that from a real failure.
      // Firefox holds one pointer capture for the mouse across all its pages: a click in a
      // file running beside a drag lands on the dragged grip. Its files run one at a time;
      // the CI job runs four of those runs beside each other, one browser each (check.yml).
      instances: group.map((browser) => ({
        browser,
        retry: 0,
        fileParallelism: browser !== 'firefox',
      })),
    },
  },
})

export default defineConfig({
  // Runs beside each other each need their own: Vite renames its dependency folder into place, and
  // two runs sharing one collide (check.yml). Unset, it is Vite's default.
  cacheDir: process.env.LINTJE_CACHE_DIR,
  test: {
    projects: [
      {
        extends: true,
        test: {
          ...unit,
          name: 'unit',
          include: ['src/**/*.test.ts'],
          exclude: ['src/**/*.browser.test.ts', ...FRESH_WINDOW],
          // One window per worker, not per file: setting one up is half the time of the run.
          isolate: false,
          setupFiles: ['src/bundle/unit-setup.ts'],
        },
      },
      {
        extends: true,
        test: {
          ...unit,
          name: 'unit-window',
          include: FRESH_WINDOW,
          setupFiles: ['src/bundle/window-setup.ts'],
        },
      },
      ...browserGroups.map((group, index) => browserProject(group, index)),
    ],
  },
})

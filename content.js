const { DEFAULT_PATTERNS, loadPatterns } = globalThis.PageNavigatorPatterns

const PAGE_LABEL = /^(?:go to )?page (\d+)(?: of \d+)?$/i
const PAGINATION = ':is(nav, [role="navigation"], [class*="pagination" i], [aria-label*="pagination" i])'
const NEXT_CONTROLS = [
  'a[rel~="next"]',
  '.artdeco-pagination__button--next',
  '[aria-label="Next page" i]',
  '[aria-label="Go to next page" i]',
  `${PAGINATION} [aria-label="Next" i]`
]
const PREVIOUS_CONTROLS = [
  'a[rel~="prev"]',
  'a[rel~="previous"]',
  '.artdeco-pagination__button--previous',
  '[aria-label="Previous page" i]',
  '[aria-label="Go to previous page" i]',
  `${PAGINATION} [aria-label="Previous" i]`
]
const ARROW_KEY_CONTROLS = 'input, textarea, select, audio, video'

let pagePatterns = DEFAULT_PATTERNS

function refreshPatterns () {
  loadPatterns((patterns) => {
    pagePatterns = patterns
  })
}

refreshPatterns()
chrome.storage.sync.onChanged.addListener(refreshPatterns)

function findPageNumber (url) {
  for (const pattern of pagePatterns) {
    const match = pattern.exec(url)
    if (/^\d+$/.test(match?.[1])) {
      const [start, end] = match.indices[1]
      return { value: parseInt(match[1]), start, end }
    }
  }
  return null
}

function isUsable (el) {
  return el && !el.disabled && el.getAttribute('aria-disabled') !== 'true'
}

function opensNewTab (el) {
  return el.tagName === 'A' && (el.target === '_blank' || el.hasAttribute('download'))
}

function findExactPageControl (targetPage, targetUrl) {
  for (const el of document.querySelectorAll('a[href], button, [role="button"]')) {
    const label = el.getAttribute('aria-label')?.trim().match(PAGE_LABEL)
    const isMatch = el.matches('a[href]')
      ? el.href === targetUrl
      : label && parseInt(label[1]) === targetPage
    if (isMatch && isUsable(el)) return el
  }
  return null
}

function findRelativeControl (direction) {
  const selectors = direction > 0 ? NEXT_CONTROLS : PREVIOUS_CONTROLS
  for (const selector of selectors) {
    const el = document.querySelector(selector)
    if (isUsable(el)) return el
  }
  return null
}

function navigateToPage (direction) {
  const currentUrl = window.location.href
  const page = findPageNumber(currentUrl)
  if (!page) return false

  const targetPage = page.value + direction
  if (targetPage < 1) return false

  const targetUrl = currentUrl.slice(0, page.start) + targetPage + currentUrl.slice(page.end)
  const control = findExactPageControl(targetPage, targetUrl) || findRelativeControl(direction)
  if (control && !opensNewTab(control)) {
    control.click()
  } else {
    window.location.href = targetUrl
  }
  return true
}

function isMeantForPage (event) {
  if (event.defaultPrevented) return false
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return false

  const [target] = event.composedPath()
  return !target.isContentEditable && !target.matches(ARROW_KEY_CONTROLS)
}

window.addEventListener('keydown', function (event) {
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
  if (!isMeantForPage(event)) return

  if (navigateToPage(event.key === 'ArrowRight' ? 1 : -1)) {
    event.preventDefault()
  }
})

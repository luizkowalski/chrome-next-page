globalThis.PageNavigatorPatterns = (function () {
  const STORAGE_KEY = 'customPatterns'

  const DEFAULT_PATTERNS = [
    /\/pages?\/(\d+)/d,
    /[?&]pages?=(\d+)/d,
    /[?&]p=(\d+)/d
  ]

  function hasCaptureGroup (pattern) {
    return new RegExp(`${pattern}|`).exec('').length > 1
  }

  function parseCustomPatterns (jsonString) {
    const parsed = JSON.parse(jsonString)
    if (!Array.isArray(parsed)) {
      throw new Error('Custom patterns must be an array')
    }
    return parsed.map((item, index) => {
      if (!item?.pattern) {
        throw new Error(`Pattern ${index + 1} must have a 'pattern' field`)
      }
      const regex = new RegExp(item.pattern, 'd')
      if (!hasCaptureGroup(item.pattern)) {
        throw new Error(`Pattern ${index + 1} must capture the page number, e.g. (\\d+)`)
      }
      return regex
    })
  }

  function loadPatterns (callback) {
    chrome.storage.sync.get([STORAGE_KEY], (result) => {
      let patterns = DEFAULT_PATTERNS
      const stored = result[STORAGE_KEY]
      if (stored) {
        try {
          patterns = [...DEFAULT_PATTERNS, ...parseCustomPatterns(stored)]
        } catch (e) {
          console.warn('Invalid custom patterns in storage')
        }
      }
      callback(patterns)
    })
  }

  return { STORAGE_KEY, DEFAULT_PATTERNS, parseCustomPatterns, loadPatterns }
})()

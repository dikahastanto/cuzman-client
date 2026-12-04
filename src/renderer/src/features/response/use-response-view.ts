import { useMemo, useState } from 'react'
import { checkJson, detectFormat, formatJson, LARGE_BODY_BYTES } from './json-format'

export type ViewMode = 'pretty' | 'raw'

interface ResponseSource {
  body: string
  headers: Record<string, string>
  size: number
}

export const useResponseView = (source: ResponseSource | null) => {
  const [mode, setMode] = useState<ViewMode>('pretty')
  const [wrap, setWrap] = useState(true)
  const [forcedBody, setForcedBody] = useState<string | null>(null)

  const body = source?.body ?? ''
  const headers = source?.headers
  const isLarge = (source?.size ?? 0) > LARGE_BODY_BYTES
  const prettyBlocked = mode === 'pretty' && isLarge && forcedBody !== body

  const format = useMemo(() => (headers ? detectFormat(headers, body) : 'text'), [headers, body])

  const view = useMemo(() => {
    if (mode === 'raw' || prettyBlocked || format !== 'json') {
      return { text: body, invalidJson: false }
    }
    const trimmed = body.trim()
    return checkJson(trimmed).ok
      ? { text: formatJson(trimmed), invalidJson: false }
      : { text: body, invalidJson: true }
  }, [mode, prettyBlocked, format, body])

  return {
    mode,
    setMode,
    wrap,
    setWrap,
    format,
    text: view.text,
    invalidJson: view.invalidJson,
    prettyBlocked,
    forcePretty: () => setForcedBody(body)
  }
}

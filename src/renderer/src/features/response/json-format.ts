export type ResponseFormat = 'json' | 'xml' | 'html' | 'text'

export type JsonCheck = { ok: true } | { ok: false; line: number | null; message: string }

const INDENT = '  '

export const LARGE_BODY_BYTES = 2 * 1024 * 1024

const NUMBER_PATTERN = /-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/y

const findErrorOffset = (text: string) => {
  let i = 0

  const fail = (): never => {
    throw new RangeError(String(i))
  }

  const skipWhitespace = () => {
    while (i < text.length && /\s/.test(text[i])) i++
  }

  const readString = () => {
    i++
    while (i < text.length) {
      const char = text[i]
      if (char === '\\') i += 2
      else if (char === '"') {
        i++
        return
      } else if (char < ' ') fail()
      else i++
    }
    fail()
  }

  const readNumber = () => {
    NUMBER_PATTERN.lastIndex = i
    const match = NUMBER_PATTERN.exec(text)
    if (!match) fail()
    else i += match[0].length
  }

  const readLiteral = (word: string) => {
    if (text.startsWith(word, i)) i += word.length
    else fail()
  }

  const readContainer = (closing: '}' | ']') => {
    i++
    skipWhitespace()
    if (text[i] === closing) {
      i++
      return
    }
    for (;;) {
      skipWhitespace()
      if (closing === '}') {
        if (text[i] !== '"') fail()
        readString()
        skipWhitespace()
        if (text[i] !== ':') fail()
        i++
      }
      readValue()
      skipWhitespace()
      if (text[i] === ',') i++
      else if (text[i] === closing) {
        i++
        return
      } else fail()
    }
  }

  const readValue = (): void => {
    skipWhitespace()
    const char = text[i]
    if (char === '{') readContainer('}')
    else if (char === '[') readContainer(']')
    else if (char === '"') readString()
    else if (char === 't') readLiteral('true')
    else if (char === 'f') readLiteral('false')
    else if (char === 'n') readLiteral('null')
    else if (char === '-' || (char >= '0' && char <= '9')) readNumber()
    else fail()
  }

  try {
    readValue()
    skipWhitespace()
    if (i < text.length) fail()
    return null
  } catch (error) {
    if (error instanceof RangeError) return Number(error.message)
    throw error
  }
}

const shortReason = (message: string) =>
  message.split(/,\s*(?:\.\.\.)?"|\s+in JSON|\s+at position/)[0]

export const checkJson = (text: string): JsonCheck => {
  try {
    JSON.parse(text)
    return { ok: true }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    const offset = findErrorOffset(text)
    const line = offset === null ? null : text.slice(0, offset).split('\n').length
    return { ok: false, line, message: shortReason(message) }
  }
}

const nextSignificant = (text: string, from: number) => {
  for (let i = from; i < text.length; i++) {
    if (!/\s/.test(text[i])) return text[i]
  }
  return ''
}

export const formatJson = (text: string) => {
  let output = ''
  let depth = 0
  let inString = false
  let escaped = false

  const newline = () => `\n${INDENT.repeat(depth)}`

  for (let i = 0; i < text.length; i++) {
    const char = text[i]

    if (inString) {
      output += char
      if (escaped) escaped = false
      else if (char === '\\') escaped = true
      else if (char === '"') inString = false
      continue
    }

    if (/\s/.test(char)) continue

    if (char === '"') {
      inString = true
      output += char
    } else if (char === '{' || char === '[') {
      const closing = char === '{' ? '}' : ']'
      if (nextSignificant(text, i + 1) === closing) {
        output += char + closing
        i = text.indexOf(closing, i + 1)
      } else {
        depth++
        output += char + newline()
      }
    } else if (char === '}' || char === ']') {
      depth = Math.max(0, depth - 1)
      output += newline() + char
    } else if (char === ',') {
      output += char + newline()
    } else if (char === ':') {
      output += ': '
    } else {
      output += char
    }
  }

  return output
}

const contentTypeOf = (headers: Record<string, string>) =>
  (
    Object.entries(headers).find(([key]) => key.toLowerCase() === 'content-type')?.[1] ?? ''
  ).toLowerCase()

const looksLikeJson = (body: string) => {
  const trimmed = body.trim()
  if (!/^[[{]/.test(trimmed) || body.length > LARGE_BODY_BYTES) return false
  return checkJson(trimmed).ok
}

export const detectFormat = (headers: Record<string, string>, body: string): ResponseFormat => {
  const contentType = contentTypeOf(headers)
  if (/[/+]json\b/.test(contentType)) return 'json'
  if (contentType.includes('html')) return 'html'
  if (/[/+]xml\b/.test(contentType)) return 'xml'
  return looksLikeJson(body) ? 'json' : 'text'
}

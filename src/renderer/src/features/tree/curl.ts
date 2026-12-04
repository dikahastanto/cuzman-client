export interface CurlInput {
  method: string
  url: string
  headers: Record<string, string>
  body?: string
}

const quote = (value: string) => `'${value.replace(/'/g, `'\\''`)}'`

export const toCurl = ({ method, url, headers, body }: CurlInput) =>
  [
    `curl -X ${method} ${quote(url)}`,
    ...Object.entries(headers).map(([key, value]) => `-H ${quote(`${key}: ${value}`)}`),
    ...(body ? [`--data-raw ${quote(body)}`] : [])
  ].join(' \\\n  ')

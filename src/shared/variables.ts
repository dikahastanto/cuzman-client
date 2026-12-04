import type { Variable } from './types'

const VARIABLE_PATTERN = /\{\{\s*([\w.-]+)\s*\}\}/g

export const toVariableMap = (variables: Variable[]) =>
  Object.fromEntries(variables.filter((v) => v.enabled).map((v) => [v.key, v.value]))

export const interpolate = (text: string, vars: Record<string, string>) =>
  text.replace(VARIABLE_PATTERN, (match, name: string) => vars[name] ?? match)

export const extractVariables = (text: string) =>
  [...text.matchAll(VARIABLE_PATTERN)].map((m) => m[1])

export const findUndefinedVariables = (text: string, vars: Record<string, string>) =>
  [...text.matchAll(VARIABLE_PATTERN)].map((m) => m[1]).filter((name) => !(name in vars))

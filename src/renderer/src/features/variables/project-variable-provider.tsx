import { useCallback, useEffect, useMemo, useRef, type ReactNode } from 'react'
import { useProjectVariables } from '@/features/workspace/use-project-variables'
import { toVariableMap } from '@shared/variables'
import { VariableProvider } from './variable-context'

export const ProjectVariableProvider = ({
  projectId,
  children
}: {
  projectId: string
  children: ReactNode
}) => {
  const variables = useProjectVariables(projectId)
  const variableData = variables.query.data
  const variableMap = useMemo(
    () => (variableData ? toVariableMap(variableData) : null),
    [variableData]
  )

  const addVariableRef = useRef(variables.addVariable)
  useEffect(() => {
    addVariableRef.current = variables.addVariable
  })
  const onAddVariable = useCallback((name: string) => addVariableRef.current(name), [])
  const value = useMemo(
    () => ({ variables: variableMap, onAddVariable }),
    [variableMap, onAddVariable]
  )

  return <VariableProvider value={value}>{children}</VariableProvider>
}

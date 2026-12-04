import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import type { EditorView } from '@codemirror/view'
import { setVariables, variableExtension, type VariableState } from './variable-extension'

const VariableContext = createContext<VariableState>({
  variables: null,
  onAddVariable: () => {}
})

export const VariableProvider = VariableContext.Provider

export const useVariableState = () => useContext(VariableContext)

export const useVariableExtension = () => {
  const state = useVariableState()
  const viewRef = useRef<EditorView | null>(null)
  const [extension] = useState(() => variableExtension(state))

  useEffect(() => {
    viewRef.current?.dispatch({ effects: setVariables.of(state) })
  }, [state])

  const onCreateEditor = useCallback((view: EditorView) => {
    viewRef.current = view
  }, [])

  return { extension, onCreateEditor }
}

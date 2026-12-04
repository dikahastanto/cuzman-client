import { useEffect, useRef } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { VARIABLES_QUERY_KEY } from '@/api/query-keys'
import type { Variable } from '@shared/types'

const SAVE_DELAY = 500

export const useProjectVariables = (projectId: string) => {
  const queryClient = useQueryClient()
  const pending = useRef<Variable[] | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  const query = useQuery({
    queryKey: [VARIABLES_QUERY_KEY, projectId],
    queryFn: () => window.api.getVariables(projectId),
    staleTime: Infinity
  })

  const save = useMutation({
    mutationFn: (variables: Variable[]) => window.api.saveVariables(projectId, variables)
  })

  useEffect(
    () => () => {
      clearTimeout(timer.current)
      if (pending.current) window.api.saveVariables(projectId, pending.current)
      pending.current = null
    },
    [projectId]
  )

  const update = (variables: Variable[]) => {
    queryClient.setQueryData([VARIABLES_QUERY_KEY, projectId], variables)
    pending.current = variables
    clearTimeout(timer.current)
    timer.current = setTimeout(() => {
      const next = pending.current
      pending.current = null
      if (next) save.mutate(next)
    }, SAVE_DELAY)
  }

  const current = () => queryClient.getQueryData<Variable[]>([VARIABLES_QUERY_KEY, projectId]) ?? []

  const addVariable = (key: string, value = '') =>
    update([...current(), { id: crypto.randomUUID(), key, value, enabled: true }])

  return { query, save, update, addVariable, current }
}

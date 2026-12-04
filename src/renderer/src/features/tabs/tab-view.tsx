import { useEffect } from 'react'
import { useQuery } from '@tanstack/react-query'
import { FileX } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { REQUEST_QUERY_KEY } from '@/api/query-keys'
import { getRequest } from '@/api/tree'
import { ApiError, errorMessage } from '@/api/client'
import { useTabStore, type RequestTab } from '@/stores/tab-store'
import { RequestEditor } from '@/features/workspace/request-editor'

interface TabViewProps {
  scope: string
  projectId: string
  tab: RequestTab
  shortcutPrefix: string
  onSave: (tabId: string, baseVersion?: string) => void
  onForceClose: (tabId: string) => void
}

const isNotFound = (error: unknown) => error instanceof ApiError && error.status === 404

export const TabView = ({
  scope,
  projectId,
  tab,
  shortcutPrefix,
  onSave,
  onForceClose
}: TabViewProps) => {
  const updateDraft = useTabStore((state) => state.updateDraft)
  const replaceDraft = useTabStore((state) => state.replaceDraft)
  const setResult = useTabStore((state) => state.setResult)

  const request = useQuery({
    queryKey: [REQUEST_QUERY_KEY, projectId, tab.requestId],
    queryFn: () => getRequest(projectId, tab.requestId!),
    enabled: !!tab.requestId && !tab.missing,
    retry: (count, error) => !isNotFound(error) && count < 1
  })

  useEffect(() => {
    if (request.data) useTabStore.getState().loadFromServer(scope, tab.id, request.data)
  }, [request.data, scope, tab.id])

  useEffect(() => {
    if (isNotFound(request.error)) useTabStore.getState().markMissing(scope, tab.id, true)
  }, [request.error, scope, tab.id])

  if (tab.missing) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
        <FileX className="size-8 text-destructive" aria-hidden />
        <div>
          <p role="alert" className="text-sm font-medium">
            Request ini sudah dihapus
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {tab.draft
              ? 'Isi yang terakhir Anda buka masih ada dan bisa disimpan sebagai request baru.'
              : 'Isinya tidak tersedia lagi.'}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => onForceClose(tab.id)}>
            Tutup tab
          </Button>
          {tab.draft && (
            <Button onClick={() => onSave(tab.id)} disabled={tab.isSaving}>
              Simpan sebagai request baru
            </Button>
          )}
        </div>
      </div>
    )
  }

  if (!tab.draft) {
    return request.error ? (
      <div className="flex-1 p-6">
        <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {errorMessage(request.error)}
        </p>
      </div>
    ) : (
      <p className="flex-1 p-6 text-sm text-muted-foreground">Memuat request...</p>
    )
  }

  return (
    <RequestEditor
      projectId={projectId}
      tab={tab}
      draft={tab.draft}
      shortcutPrefix={shortcutPrefix}
      onChange={(patch) => updateDraft(scope, tab.id, patch)}
      onSave={(baseVersion) => onSave(tab.id, baseVersion)}
      onReloadLatest={(latest) => replaceDraft(scope, tab.id, latest)}
      onResult={(result) => setResult(scope, tab.id, result)}
    />
  )
}

import { useMemo, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { VARIABLES_QUERY_KEY } from '@/api/query-keys'
import { showToast } from '@/stores/toast-store'
import { ScriptEditor } from '@/features/script/script-editor'
import { ScriptConsole } from '@/features/script/script-console'
import { projectHostVariables } from '@/features/script/host-variables'
import { AlignLeft, Plus, Save } from 'lucide-react'
import { useDefaultLayout } from 'react-resizable-panels'
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from '@/components/ui/resizable'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import type { ApiRequest, HttpMethod, HttpResult, KeyValue } from '@shared/types'
import type { RequestTab as OpenTab } from '@/stores/tab-store'
import { KeyValueEditor } from './key-value-editor'
import { buildRequest, METHODS_WITHOUT_BODY, type BodyType, type TabDraft } from './build-request'
import { METHOD_COLORS, METHODS } from './method-style'
import { UrlInput } from './url-input'
import { BodyEditor } from './body-editor'
import { ResponseToolbar } from '@/features/response/response-toolbar'
import { ResponseViewer } from '@/features/response/response-viewer'
import { useResponseView } from '@/features/response/use-response-view'
import { checkJson, formatJson } from '@/features/response/json-format'
import { useVariableState } from '@/features/variables/variable-context'
import { findUndefinedVariables } from '@shared/variables'
import { useProjectDetail } from '@/features/project-auth/use-project-auth'
import { RequestAuthToggle } from '@/features/project-auth/request-auth-toggle'

const BODY_TYPES: { value: BodyType; label: string }[] = [
  { value: 'none', label: 'None' },
  { value: 'json', label: 'JSON' },
  { value: 'text', label: 'Text' },
  { value: 'form-urlencoded', label: 'Form URL Encoded' }
]

type RequestTab = 'params' | 'headers' | 'body' | 'script'
type ResponseTab = 'body' | 'headers' | 'console'

const isValidJson = (text: string) => {
  try {
    JSON.parse(text)
    return true
  } catch {
    return false
  }
}

const formatSize = (size: number) => (size < 1024 ? `${size} B` : `${(size / 1024).toFixed(1)} KB`)

const statusStyle = (status: number) => {
  if (status < 300) return 'bg-method-get/10 text-method-get ring-method-get/25'
  if (status < 400) return 'bg-method-post/10 text-method-post ring-method-post/25'
  return 'bg-destructive/10 text-destructive ring-destructive/25'
}

const hasActiveAuthorizationHeader = (rows: KeyValue[]) =>
  rows.some((row) => row.enabled && row.key.trim().toLowerCase() === 'authorization')

const countActive = (rows: KeyValue[]) => rows.filter((row) => row.enabled && row.key.trim()).length

interface TabItem<T extends string> {
  value: T
  label: string
  count?: number
  dot?: 'primary' | 'destructive'
}

const Tabs = <T extends string>({
  items,
  value,
  onChange,
  label
}: {
  items: TabItem<T>[]
  value: T
  onChange: (value: T) => void
  label: string
}) => (
  <div role="tablist" aria-label={label} className="flex gap-1">
    {items.map((item) => (
      <button
        key={item.value}
        type="button"
        role="tab"
        aria-selected={value === item.value}
        onClick={() => onChange(item.value)}
        className={cn(
          'relative flex h-9 cursor-pointer items-center gap-1.5 px-3 text-sm transition-colors',
          value === item.value
            ? 'font-medium text-foreground after:absolute after:inset-x-2 after:-bottom-px after:h-0.5 after:rounded-full after:bg-primary'
            : 'text-muted-foreground hover:text-foreground'
        )}
      >
        {item.label}
        {!!item.count && (
          <span className="rounded-full bg-muted px-1.5 text-[11px] font-medium text-muted-foreground tabular-nums">
            {item.count}
          </span>
        )}
        {item.dot && (
          <span
            aria-hidden
            className={cn(
              'size-1.5 rounded-full',
              item.dot === 'primary' ? 'bg-primary' : 'bg-destructive'
            )}
          />
        )}
      </button>
    ))}
  </div>
)

interface RequestEditorProps {
  projectId: string
  tab: OpenTab
  draft: TabDraft
  onChange: (patch: Partial<TabDraft>) => void
  onSave: (baseVersion?: string) => void
  onReloadLatest: (request: ApiRequest) => void
  onResult: (result: HttpResult) => void
  shortcutPrefix: string
}

export const RequestEditor = ({
  projectId,
  tab,
  draft,
  onChange,
  onSave,
  onReloadLatest,
  onResult,
  shortcutPrefix
}: RequestEditorProps) => {
  const { variables, onAddVariable } = useVariableState()
  const queryClient = useQueryClient()
  const splitLayout = useDefaultLayout({ id: 'cuzman-request-layout' })
  const [requestTab, setRequestTab] = useState<RequestTab>('params')
  const [responseTab, setResponseTab] = useState<ResponseTab>('body')
  const [formatError, setFormatError] = useState<string | null>(null)
  const [sending, setSending] = useState(false)
  const result = tab.lastResult
  const projectAuth = useProjectDetail(projectId).data?.auth
  const manualAuthorization = hasActiveAuthorizationHeader(draft.headers)
  const responseView = useResponseView(result?.ok ? result : null)

  const patch = onChange
  const bodyIgnored = draft.bodyType !== 'none' && METHODS_WITHOUT_BODY.includes(draft.method)
  const jsonInvalid =
    draft.bodyType === 'json' && draft.bodyText.trim() !== '' && !isValidJson(draft.bodyText)
  const canSave = (tab.isDirty || !tab.requestId) && !tab.isSaving

  const formatBodyText = () => {
    if (draft.bodyType !== 'json') return
    const check = checkJson(draft.bodyText)
    if (!check.ok) {
      setFormatError(
        check.line
          ? `JSON tidak valid di baris ${check.line}: ${check.message}`
          : `JSON tidak valid: ${check.message}`
      )
      return
    }
    setFormatError(null)
    patch({ bodyText: formatJson(draft.bodyText.trim()) })
  }

  const handleSend = async () => {
    if (sending || !draft.url) return
    setSending(true)
    try {
      const sent = await window.api.sendRequest({
        ...buildRequest(draft),
        projectId,
        auth: draft.auth,
        projectAuth,
        postScript: draft.postScript
      })
      onResult(sent)
      const changes = sent.ok ? (sent.script?.changes.length ?? 0) : 0
      if (sent.ok && sent.script) {
        queryClient.invalidateQueries({ queryKey: [VARIABLES_QUERY_KEY, projectId] })
      }
      if (changes > 0) showToast(`${changes} variabel diperbarui oleh script`)
    } finally {
      setSending(false)
    }
  }

  const script = result?.ok ? result.script : undefined
  const hostChanges = useMemo(() => {
    if (!script?.changes.length) return []
    const hosts = projectHostVariables(projectId, queryClient)
    return script.changes.filter((change) => hosts.has(change.key)).map((change) => change.key)
  }, [script, projectId, queryClient])

  const missingVariables = variables
    ? [...new Set(findUndefinedVariables(draft.url, variables))]
    : []

  return (
    <main className="flex min-w-0 flex-1 flex-col">
      <div className="flex items-center gap-2 px-4 pt-3">
        <input
          value={draft.name}
          onChange={(event) => patch({ name: event.target.value })}
          aria-label="Nama request"
          placeholder="Nama request"
          className="h-8 min-w-0 flex-1 rounded-md bg-transparent px-2 text-sm font-semibold outline-none hover:bg-muted focus:bg-muted"
        />
        {tab.isDirty && <span className="text-xs text-muted-foreground">Belum disimpan</span>}
        <Button
          size="sm"
          variant="outline"
          disabled={!canSave}
          onClick={() => onSave()}
          title={`Simpan (${shortcutPrefix}S)`}
        >
          <Save className="size-3.5" aria-hidden />
          {tab.isSaving ? 'Menyimpan...' : 'Simpan'}
        </Button>
      </div>

      {tab.conflict && (
        <div
          role="alert"
          className="mx-4 mt-3 flex flex-wrap items-center gap-3 rounded-lg border border-method-post/40 bg-method-post/10 px-3 py-2 text-sm"
        >
          <span className="flex-1">
            Request ini sudah diubah oleh {tab.conflict.updatedBy?.name ?? 'anggota lain'}. Muat
            versi terbaru atau timpa dengan versi Anda.
          </span>
          <Button size="sm" variant="outline" onClick={() => onReloadLatest(tab.conflict!)}>
            Muat versi terbaru
          </Button>
          <Button size="sm" onClick={() => onSave(tab.conflict!.updatedAt)}>
            Timpa
          </Button>
        </div>
      )}

      {tab.saveError && (
        <p
          role="alert"
          className="mx-4 mt-3 rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive"
        >
          {tab.saveError}
        </p>
      )}

      <form
        className="p-4 pb-0"
        onSubmit={(event) => {
          event.preventDefault()
          handleSend()
        }}
      >
        <div className="flex items-center gap-2">
          <select
            value={draft.method}
            onChange={(event) => patch({ method: event.target.value as HttpMethod })}
            aria-label="Method"
            className={cn(
              'h-9 w-28 shrink-0 cursor-pointer rounded-md border border-input bg-background px-3 font-mono text-sm font-semibold outline-none transition-[border-color,box-shadow] focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25',
              METHOD_COLORS[draft.method]
            )}
          >
            {METHODS.map((item) => (
              <option key={item} value={item} className="text-foreground">
                {item}
              </option>
            ))}
          </select>
          <UrlInput value={draft.url} onChange={(url) => patch({ url })} onSubmit={handleSend} />
          <Button type="submit" disabled={sending || !draft.url} className="shrink-0 px-6">
            {sending ? 'Mengirim...' : 'Send'}
          </Button>
        </div>
        {missingVariables.length > 0 && (
          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
            <span className="text-destructive">Variabel belum didefinisikan:</span>
            {missingVariables.map((name) => (
              <button
                key={name}
                type="button"
                onClick={() => onAddVariable(name)}
                className="inline-flex h-6 cursor-pointer items-center gap-1 rounded-md border border-destructive/40 px-2 font-mono text-destructive hover:bg-destructive/10"
              >
                <Plus className="size-3" aria-hidden />
                Tambah variabel {name}
              </button>
            ))}
          </div>
        )}
      </form>

      <RequestAuthToggle
        projectId={projectId}
        auth={draft.auth}
        onChange={(auth) => patch({ auth })}
        manualAuthorization={manualAuthorization}
      />

      <ResizablePanelGroup
        id="cuzman-request-layout"
        orientation="vertical"
        defaultLayout={splitLayout.defaultLayout}
        onLayoutChanged={splitLayout.onLayoutChanged}
        className="min-h-0 flex-1"
      >
        <ResizablePanel id="request" defaultSize="45%" minSize="15%" className="flex">
          <section className="flex min-h-0 w-full flex-col">
            <div className="border-b border-border px-4">
              <Tabs
                label="Bagian request"
                value={requestTab}
                onChange={setRequestTab}
                items={[
                  { value: 'params', label: 'Params', count: countActive(draft.params) },
                  { value: 'headers', label: 'Headers', count: countActive(draft.headers) },
                  { value: 'body', label: 'Body', count: draft.bodyType === 'none' ? 0 : 1 },
                  {
                    value: 'script',
                    label: 'Script',
                    dot: draft.postScript.trim() ? 'primary' : undefined
                  }
                ]}
              />
            </div>
            <div role="tabpanel" className="min-h-0 flex-1 overflow-auto p-4">
              {requestTab === 'params' && (
                <KeyValueEditor
                  rows={draft.params}
                  onChange={(params) => patch({ params })}
                  keyPlaceholder="Parameter"
                  variableValues
                />
              )}
              {requestTab === 'headers' && (
                <KeyValueEditor
                  rows={draft.headers}
                  onChange={(headers) => patch({ headers })}
                  keyPlaceholder="Header"
                  variableValues
                />
              )}
              {requestTab === 'script' && (
                <ScriptEditor
                  value={draft.postScript}
                  onChange={(postScript) => patch({ postScript })}
                />
              )}
              {requestTab === 'body' && (
                <div className="flex h-full flex-col gap-3">
                  <div
                    className="flex flex-wrap items-center gap-1"
                    role="radiogroup"
                    aria-label="Tipe body"
                  >
                    {BODY_TYPES.map((item) => (
                      <button
                        key={item.value}
                        type="button"
                        role="radio"
                        aria-checked={draft.bodyType === item.value}
                        onClick={() => patch({ bodyType: item.value })}
                        className={cn(
                          'h-7 cursor-pointer rounded-md px-2.5 text-xs font-medium transition-colors',
                          draft.bodyType === item.value
                            ? 'bg-primary text-primary-foreground'
                            : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                        )}
                      >
                        {item.label}
                      </button>
                    ))}
                    <div className="ml-auto flex items-center gap-3">
                      {bodyIgnored && (
                        <span className="text-xs text-method-post">
                          Body tidak dikirim untuk {draft.method}
                        </span>
                      )}
                      {jsonInvalid && !bodyIgnored && (
                        <span className="text-xs text-destructive">JSON tidak valid</span>
                      )}
                      {draft.bodyType === 'json' && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={formatBodyText}
                          title="Format JSON (Shift+Alt+F)"
                        >
                          <AlignLeft className="size-3.5" aria-hidden />
                          Format
                        </Button>
                      )}
                    </div>
                  </div>
                  {formatError && draft.bodyType === 'json' && (
                    <p role="alert" className="text-xs text-destructive">
                      {formatError}
                    </p>
                  )}
                  {draft.bodyType === 'none' && (
                    <p className="text-sm text-muted-foreground">Request ini tidak memakai body.</p>
                  )}
                  {(draft.bodyType === 'json' || draft.bodyType === 'text') && (
                    <BodyEditor
                      key={draft.bodyType}
                      value={draft.bodyText}
                      onChange={(bodyText) => {
                        setFormatError(null)
                        patch({ bodyText })
                      }}
                      onFormat={formatBodyText}
                      language={draft.bodyType}
                      invalid={jsonInvalid}
                    />
                  )}
                  {draft.bodyType === 'form-urlencoded' && (
                    <KeyValueEditor
                      rows={draft.bodyFields}
                      onChange={(bodyFields) => patch({ bodyFields })}
                      keyPlaceholder="Field"
                      variableValues
                    />
                  )}
                </div>
              )}
            </div>
          </section>
        </ResizablePanel>
        <ResizableHandle withHandle />
        <ResizablePanel id="response" minSize="15%" className="flex">
          <section className="flex min-h-0 w-full flex-col" aria-live="polite">
            <div className="flex items-center justify-between gap-4 border-b border-border px-4">
              <Tabs
                label="Bagian response"
                value={responseTab}
                onChange={setResponseTab}
                items={[
                  { value: 'body', label: 'Response' },
                  {
                    value: 'headers',
                    label: 'Headers',
                    count: result?.ok ? Object.keys(result.headers).length : 0
                  },
                  {
                    value: 'console',
                    label: 'Console',
                    count: script?.logs.length ?? 0,
                    dot: script?.error ? 'destructive' : undefined
                  }
                ]}
              />
              {result?.ok && (
                <div className="flex items-center gap-3 text-xs text-muted-foreground tabular-nums">
                  {responseTab === 'body' && (
                    <ResponseToolbar
                      mode={responseView.mode}
                      onModeChange={responseView.setMode}
                      wrap={responseView.wrap}
                      onWrapChange={responseView.setWrap}
                      copyText={responseView.text}
                    />
                  )}
                  <span
                    className={cn(
                      'rounded-md px-2 py-0.5 font-semibold ring-1 ring-inset',
                      statusStyle(result.status)
                    )}
                  >
                    {result.status} {result.statusText}
                  </span>
                  <span>{result.time} ms</span>
                  <span>{formatSize(result.size)}</span>
                </div>
              )}
            </div>
            <div className="min-h-0 flex-1 overflow-auto">
              {sending && <p className="p-4 text-sm text-muted-foreground">Mengirim request...</p>}
              {!sending && !result && (
                <div className="flex h-full flex-col items-center justify-center gap-1 text-center">
                  <p className="text-sm font-medium">Belum ada response</p>
                  <p className="text-xs text-muted-foreground">
                    Isi URL lalu tekan Send atau Enter
                  </p>
                </div>
              )}
              {!sending && result && !result.ok && (
                <div
                  role="alert"
                  className="m-4 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
                >
                  <p className="font-medium">Request gagal ({result.time} ms)</p>
                  <p className="mt-1 font-mono text-xs">{result.error}</p>
                </div>
              )}
              {!sending && result?.ok && responseTab === 'body' && (
                <div className="relative flex h-full min-h-0 flex-col">
                  {responseView.prettyBlocked && responseView.format === 'json' && (
                    <div className="flex items-center gap-3 border-b border-border bg-muted/40 px-4 py-2 text-xs text-muted-foreground">
                      <span className="flex-1">
                        Response lebih dari 2 MB, ditampilkan tanpa format supaya aplikasi tetap
                        ringan.
                      </span>
                      <Button size="sm" variant="outline" onClick={responseView.forcePretty}>
                        Tetap format
                      </Button>
                    </div>
                  )}
                  {responseView.invalidJson && (
                    <span className="absolute top-2 right-4 z-10 rounded-sm bg-destructive/10 px-1.5 py-0.5 text-[11px] font-medium text-destructive">
                      JSON tidak valid
                    </span>
                  )}
                  <div className="min-h-0 flex-1">
                    <ResponseViewer
                      text={responseView.text}
                      format={responseView.format}
                      wrap={responseView.wrap}
                    />
                  </div>
                </div>
              )}
              {!sending && result?.ok && responseTab === 'console' && (
                <ScriptConsole script={script} hostChanges={hostChanges} />
              )}
              {!sending && result?.ok && responseTab === 'headers' && (
                <div className="flex flex-col">
                  <section className="p-4">
                    <h3 className="mb-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">
                      Response headers
                    </h3>
                    <dl className="grid grid-cols-[minmax(8rem,auto)_1fr] gap-x-6 gap-y-1.5 font-mono text-xs">
                      {Object.entries(result.headers).map(([key, value]) => (
                        <div key={key} className="contents">
                          <dt className="text-muted-foreground">{key}</dt>
                          <dd className="[overflow-wrap:anywhere]">{value}</dd>
                        </div>
                      ))}
                    </dl>
                  </section>
                  {result.sent && (
                    <section className="border-t border-border p-4">
                      <h3 className="mb-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">
                        Request headers
                      </h3>
                      <p className="mb-2 font-mono text-xs [overflow-wrap:anywhere]">
                        {result.sent.url}
                      </p>
                      <dl className="grid grid-cols-[minmax(8rem,auto)_1fr] gap-x-6 gap-y-1.5 font-mono text-xs">
                        {Object.entries(result.sent.headers).map(([key, value]) => (
                          <div key={key} className="contents">
                            <dt className="text-muted-foreground">{key}</dt>
                            <dd className="[overflow-wrap:anywhere]">{value}</dd>
                          </div>
                        ))}
                      </dl>
                      <p className="mt-3 text-[11px] text-muted-foreground">
                        Nilai authorization disamarkan. Header bawaan seperti User-Agent ditambahkan
                        otomatis saat dikirim.
                      </p>
                    </section>
                  )}
                </div>
              )}
            </div>
          </section>
        </ResizablePanel>
      </ResizablePanelGroup>
    </main>
  )
}

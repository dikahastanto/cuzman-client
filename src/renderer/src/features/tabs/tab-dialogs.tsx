import { useCallback, useMemo, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import type { Folder } from '@shared/types'

export type CloseChoice = 'save' | 'discard' | 'cancel'

export interface SaveAsTarget {
  name: string
  folderId: string | null
}

interface ClosePrompt {
  title: string
  resolve: (choice: CloseChoice) => void
}

interface SaveAsPrompt {
  name: string
  resolve: (target: SaveAsTarget | null) => void
}

const ROOT_VALUE = ''

const folderOptions = (folders: Folder[]) => {
  const result: { id: string; label: string }[] = []
  const walk = (parentId: string | null, depth: number) => {
    for (const folder of folders.filter((item) => item.parentId === parentId)) {
      result.push({ id: folder.id, label: `${'  '.repeat(depth)}${folder.name}` })
      walk(folder.id, depth + 1)
    }
  }
  walk(null, 0)
  return result
}

const SaveAsForm = ({
  initialName,
  folders,
  onSubmit,
  onCancel
}: {
  initialName: string
  folders: Folder[]
  onSubmit: (target: SaveAsTarget) => void
  onCancel: () => void
}) => {
  const [name, setName] = useState(initialName)
  const [folderId, setFolderId] = useState(ROOT_VALUE)
  const options = useMemo(() => folderOptions(folders), [folders])

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        if (name.trim()) onSubmit({ name: name.trim(), folderId: folderId || null })
      }}
    >
      <div className="flex flex-col gap-2">
        <Label htmlFor="save-as-name">Nama request</Label>
        <Input
          id="save-as-name"
          autoFocus
          required
          value={name}
          onChange={(event) => setName(event.target.value)}
          onFocus={(event) => event.target.select()}
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="save-as-folder">Folder</Label>
        <select
          id="save-as-folder"
          value={folderId}
          onChange={(event) => setFolderId(event.target.value)}
          className="h-9 cursor-pointer rounded-md border border-input bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25"
        >
          <option value={ROOT_VALUE}>Root project</option>
          {options.map((option) => (
            <option key={option.id} value={option.id}>
              {option.label}
            </option>
          ))}
        </select>
      </div>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onCancel}>
          Batal
        </Button>
        <Button type="submit" disabled={!name.trim()}>
          Simpan
        </Button>
      </div>
    </form>
  )
}

export const useTabDialogs = (folders: Folder[]) => {
  const [closePrompt, setClosePrompt] = useState<ClosePrompt | null>(null)
  const [saveAsPrompt, setSaveAsPrompt] = useState<SaveAsPrompt | null>(null)

  const confirmClose = useCallback(
    (title: string) => new Promise<CloseChoice>((resolve) => setClosePrompt({ title, resolve })),
    []
  )

  const askSaveAs = useCallback(
    (name: string) =>
      new Promise<SaveAsTarget | null>((resolve) => setSaveAsPrompt({ name, resolve })),
    []
  )

  const resolveClose = (choice: CloseChoice) => {
    closePrompt?.resolve(choice)
    setClosePrompt(null)
  }

  const resolveSaveAs = (target: SaveAsTarget | null) => {
    saveAsPrompt?.resolve(target)
    setSaveAsPrompt(null)
  }

  const dialogs = (
    <>
      <Dialog
        open={!!closePrompt}
        onClose={() => resolveClose('cancel')}
        title="Simpan perubahan?"
        description={
          <>
            Request <span className="font-medium text-foreground">{closePrompt?.title}</span> punya
            perubahan yang belum disimpan.
          </>
        }
      >
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={() => resolveClose('cancel')}>
            Batal
          </Button>
          <Button variant="outline" onClick={() => resolveClose('discard')}>
            Jangan simpan
          </Button>
          <Button autoFocus onClick={() => resolveClose('save')}>
            Simpan
          </Button>
        </div>
      </Dialog>
      <Dialog
        open={!!saveAsPrompt}
        onClose={() => resolveSaveAs(null)}
        title="Simpan request"
        description="Pilih nama dan folder untuk request ini."
      >
        {saveAsPrompt && (
          <SaveAsForm
            initialName={saveAsPrompt.name}
            folders={folders}
            onSubmit={resolveSaveAs}
            onCancel={() => resolveSaveAs(null)}
          />
        )}
      </Dialog>
    </>
  )

  return { confirmClose, askSaveAs, dialogs }
}

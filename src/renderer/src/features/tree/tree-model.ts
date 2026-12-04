import type { Folder, TreeRequest } from '@shared/types'

export interface TreeData {
  folders: Folder[]
  requests: TreeRequest[]
}

export type NodeKind = 'folder' | 'request'

export interface NodeRef {
  kind: NodeKind
  id: string
}

export type DropTarget =
  | { kind: 'inside'; folderId: string }
  | { kind: 'before' | 'after'; node: NodeRef }
  | { kind: 'root' }

export interface Placement {
  parentId: string | null
  index: number
}

export interface MoveChange {
  kind: NodeKind
  id: string
  parentId: string | null
  sortOrder: number
}

interface Ordered {
  id: string
  sortOrder: number
}

const byOrder = (a: Ordered, b: Ordered) =>
  a.sortOrder - b.sortOrder || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)

export const nodeKey = (node: NodeRef) => `${node.kind}:${node.id}`

export const parseNodeKey = (key: string): NodeRef | null => {
  const [kind, ...rest] = key.split(':')
  if (kind !== 'folder' && kind !== 'request') return null
  return { kind, id: rest.join(':') }
}

export const parentOf = (tree: TreeData, node: NodeRef): string | null | undefined =>
  node.kind === 'folder'
    ? tree.folders.find((folder) => folder.id === node.id)?.parentId
    : tree.requests.find((request) => request.id === node.id)?.folderId

export const isInsideFolder = (tree: TreeData, folderId: string, ancestorId: string) => {
  const parents = new Map(tree.folders.map((folder) => [folder.id, folder.parentId]))
  for (let cursor: string | null | undefined = folderId; cursor; cursor = parents.get(cursor)) {
    if (cursor === ancestorId) return true
  }
  return false
}

export const folderContents = (tree: TreeData, folderId: string) => {
  const folderIds = tree.folders
    .filter((folder) => folder.id !== folderId && isInsideFolder(tree, folder.id, folderId))
    .map((folder) => folder.id)
  const inside = new Set([folderId, ...folderIds])
  const requestIds = tree.requests
    .filter((request) => request.folderId && inside.has(request.folderId))
    .map((request) => request.id)
  return { folderIds, requestIds }
}

const siblings = (tree: TreeData, kind: NodeKind, parentId: string | null, excludeId: string) =>
  (kind === 'folder'
    ? tree.folders.filter((folder) => folder.parentId === parentId)
    : tree.requests.filter((request) => request.folderId === parentId)
  )
    .filter((item) => item.id !== excludeId)
    .sort(byOrder)

export const resolveDrop = (
  tree: TreeData,
  dragged: NodeRef,
  target: DropTarget
): Placement | null => {
  if (parentOf(tree, dragged) === undefined) return null

  if (target.kind === 'root') {
    return { parentId: null, index: siblings(tree, dragged.kind, null, dragged.id).length }
  }

  if (target.kind === 'inside') {
    if (!tree.folders.some((folder) => folder.id === target.folderId)) return null
    if (dragged.kind === 'folder' && isInsideFolder(tree, target.folderId, dragged.id)) return null
    return {
      parentId: target.folderId,
      index: siblings(tree, dragged.kind, target.folderId, dragged.id).length
    }
  }

  if (target.node.kind !== dragged.kind || target.node.id === dragged.id) return null
  const parentId = parentOf(tree, target.node)
  if (parentId === undefined) return null
  if (dragged.kind === 'folder' && parentId && isInsideFolder(tree, parentId, dragged.id)) {
    return null
  }
  const list = siblings(tree, dragged.kind, parentId, dragged.id)
  const position = list.findIndex((item) => item.id === target.node.id)
  return { parentId, index: position + (target.kind === 'after' ? 1 : 0) }
}

export const applyMove = (tree: TreeData, dragged: NodeRef, placement: Placement) => {
  const items: (Folder | TreeRequest)[] = dragged.kind === 'folder' ? tree.folders : tree.requests
  const moving = items.find((item) => item.id === dragged.id)
  if (!moving) return { tree, changes: [] as MoveChange[] }

  const ordered = siblings(tree, dragged.kind, placement.parentId, dragged.id)
  ordered.splice(Math.min(placement.index, ordered.length), 0, moving)

  const changes: MoveChange[] = ordered.flatMap((item, sortOrder) => {
    const currentParent = 'parentId' in item ? item.parentId : item.folderId
    return currentParent === placement.parentId && item.sortOrder === sortOrder
      ? []
      : [{ kind: dragged.kind, id: item.id, parentId: placement.parentId, sortOrder }]
  })

  const updates = new Map(changes.map((change) => [change.id, change]))
  const next: TreeData =
    dragged.kind === 'folder'
      ? {
          ...tree,
          folders: tree.folders
            .map((folder) => {
              const change = updates.get(folder.id)
              return change
                ? { ...folder, parentId: change.parentId, sortOrder: change.sortOrder }
                : folder
            })
            .sort(byOrder)
        }
      : {
          ...tree,
          requests: tree.requests
            .map((request) => {
              const change = updates.get(request.id)
              return change
                ? { ...request, folderId: change.parentId, sortOrder: change.sortOrder }
                : request
            })
            .sort(byOrder)
        }

  return { tree: next, changes }
}

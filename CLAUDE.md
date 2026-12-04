# API Client Kantor

Aplikasi desktop mirip Postman untuk internal kantor. Frontend dulu, backend dibahas belakangan.
Dokumentasi dan percakapan memakai Bahasa Indonesia.

## Perintah

- Package manager: **pnpm** (jangan pakai npm/yarn)
- `pnpm dev` jalankan aplikasi
- `pnpm typecheck` cek tipe (node + web)
- `pnpm lint` dan `pnpm format`
- Tambah komponen shadcn: `pnpm dlx shadcn@latest add <nama>`

Setelah mengubah kode, jalankan `pnpm typecheck` dan perbaiki error sebelum selesai.

## Gaya kode (wajib)

- Tanpa titik koma (`;`)
- Tanpa komentar di kode
- Single quote, tanpa trailing comma, sesuai `.prettierrc.yaml`
- Arrow function + named export untuk komponen dan fungsi (`export const LoginPage = () => ...`)
- Nama file kebab-case (`login-page.tsx`, `session-store.ts`)
- TypeScript strict, hindari `any`

## Stack

- Electron + electron-vite + electron-builder
- React 19 + TypeScript
- Tailwind CSS v4 + shadcn/ui + lucide-react
- React Router (`createHashRouter`, import dari `react-router`)
- TanStack Query untuk data server, query key berupa konstanta di `src/renderer/src/api/query-keys.ts`
  (contoh `PROJECTS_QUERY_KEY`)
- Zustand hanya untuk state UI (session, tab terbuka, draft request)
- zod untuk validasi
- CodeMirror 6 (`@uiw/react-codemirror`) untuk editor body/response (belum dipasang)
- dnd-kit untuk drag-drop tree (belum dipasang)

Catatan shadcn: versi baru bisa berbasis Base UI, jadi jangan andalkan prop `asChild`.
Cek dulu file di `src/renderer/src/components/ui/` sebelum memakai API komponen.

## Struktur

```
src/
  main/       proses utama Electron (window, IPC handler, http executor)
  preload/    expose window.api lewat contextBridge
  shared/     tipe & helper yang dipakai main dan renderer
  renderer/src/
    api/          pemanggil backend + konstanta query key
    components/   komponen umum, ui/ hasil shadcn
    features/     auth, projects, workspace, members (satu folder per fitur)
    lib/          util, query-client
    stores/       store zustand
    router.tsx
```

Alias: `@/` → `src/renderer/src`, `@shared/` → `src/shared`.

## Aturan arsitektur

- Request HTTP ke API target **selalu** dijalankan di main process (`src/main/http.ts`) lewat IPC
  `http:send`, bukan `fetch` dari renderer. Tujuannya bebas CORS dan bisa akses API internal kantor.
- Setiap kemampuan baru main process: tambah ke interface `Api` di `src/shared/api.ts`,
  implementasi di `src/preload/index.ts`, handler di `src/main/`.
- Renderer tetap `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`.
- Access token disimpan di memori. Refresh token dienkripsi `safeStorage` di main process.

## Aturan bisnis

- Wajib login sebelum memakai aplikasi.
- Hierarki: User → Project → Folder (bisa bersarang, `parentId`) → Request.
  Request boleh di root project (`folderId: null`).
- Satu project punya tepat 1 owner (`projects.owner_id`), sisanya member.
- Member setara owner (CRUD folder/request, rename, hapus project), kecuali:
  undang anggota, keluarkan anggota, transfer kepemilikan → khusus owner.
- Owner tidak bisa keluar project sebelum transfer kepemilikan.
- Hapus project memakai konfirmasi mengetik nama project.
- Variabel `{{nama}}`: tidak ada environment Dev/Staging/Prod. Tiap user punya variabel sendiri
  per project, disimpan **lokal** terenkripsi `safeStorage`, tidak dikirim ke server.
  Helper ada di `src/shared/variables.ts`. Interpolasi dilakukan di main process sebelum request dikirim.
  Variabel yang belum didefinisikan ditandai merah di URL bar.
- Konflik edit request: kirim `updatedAt`, server menolak (409) jika versi sudah usang.

## Status

Sudah ada: scaffold, routing + guard login (login masih dummy), daftar project dummy,
workspace dengan URL bar + Send yang berjalan lewat IPC.

Berikutnya: sidebar tree folder/request, tab request (Params, Headers, Body, Auth), editor CodeMirror,
panel variabel, halaman pengaturan anggota, lalu integrasi backend.

- Warna: palet Fuchsia di src/renderer/src/assets/main.css. Selalu pakai token (bg-primary,
  text-muted-foreground, text-method-get, bg-variable-bg, dst), jangan hardcode warna atau
  pakai warna bawaan Tailwind seperti text-green-600. Mode gelap jadi default (class="dark" di <html>).

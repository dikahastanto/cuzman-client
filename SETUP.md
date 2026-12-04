# Setup Awal Frontend API Client

Butuh Node.js 20.19+ atau 22+.

## 1. Scaffold project electron-vite

```bash
npm create @quick-start/electron@latest api-client -- --template react-ts
cd api-client
```

Jawaban prompt yang disarankan:
- Add Electron updater plugin? → **Yes**
- Enable Electron download mirror proxy? → **No** (pilih Yes hanya jika unduhan Electron sangat lambat)

## 2. Pasang dependensi

```bash
npm install
npm i react-router @tanstack/react-query zustand zod
npm i -D tailwindcss @tailwindcss/vite
```

## 3. Hapus file contoh dari template

```bash
rm src/renderer/src/App.tsx
rm src/renderer/src/components/Versions.tsx
rm src/renderer/src/assets/base.css src/renderer/src/assets/*.svg
rm src/preload/index.d.ts
```

## 4. Salin isi starter ini ke folder project

Salin semua file dari paket ini ke folder `api-client`, timpa file yang sudah ada
(kecuali `SETUP.md`). File yang ditimpa:

- `electron.vite.config.ts`, `tsconfig.json`, `tsconfig.node.json`, `tsconfig.web.json`
- `src/main/index.ts`, `src/preload/index.ts`
- `src/renderer/index.html`, `src/renderer/src/main.tsx`, `src/renderer/src/env.d.ts`,
  `src/renderer/src/assets/main.css`

Catatan: kalau `src/main/index.ts` bawaan template Anda memakai path preload selain
`../preload/index.js` (misalnya `index.mjs`), sesuaikan baris `preload:` di file baru.

## 5. Inisialisasi shadcn/ui

CLI shadcn belum bisa mendeteksi electron-vite, jadi paket ini menyertakan
`vite.config.ts` sementara khusus agar `shadcn init` berhasil.

```bash
npx shadcn@latest init
```

- Jika ditanya file CSS, arahkan ke `src/renderer/src/assets/main.css`.
- Jika ditanya alias import, pakai `@/` (sudah diatur di `tsconfig.json`).

Lalu tambahkan komponen yang dipakai halaman awal:

```bash
npx shadcn@latest add button input label card badge
```

Setelah itu **hapus `vite.config.ts`**, karena build memakai `electron.vite.config.ts`.

```bash
rm vite.config.ts
```

## 6. Cek format kode

Pastikan `.prettierrc.yaml` bawaan template berisi `semi: false` dan `singleQuote: true`,
lalu rapikan file hasil generate shadcn:

```bash
npm run format
```

## 7. Jalankan

```bash
npm run dev
```

Alur uji coba:
1. Halaman login muncul → isi email & password apa saja → Masuk (login masih dummy).
2. Pilih salah satu project dummy.
3. Klik **Send** pada URL contoh → response JSON, status, waktu, dan ukuran tampil.
   Ini membuktikan request berjalan lewat main process (IPC), tanpa CORS.

## Struktur

```
src/
  main/           index.ts (window), http.ts (eksekusi request via IPC)
  preload/        index.ts (window.api), global.d.ts (tipe window.api)
  shared/         types.ts, api.ts, variables.ts — dipakai main & renderer
  renderer/src/
    api/          konstanta query key
    components/   app-header.tsx, ui/ (hasil shadcn)
    features/
      auth/       login-page, require-auth
      projects/   projects-page
      workspace/  workspace-page
      members/    project-settings-page
    lib/          query-client.ts, utils.ts (hasil shadcn)
    stores/       session-store.ts
    router.tsx
    main.tsx
```

Alias: `@/` → `src/renderer/src`, `@shared/` → `src/shared`.

Yang belum ada (tahap berikutnya): login sungguhan ke backend + refresh token via
safeStorage, tree folder/request, tab request, editor CodeMirror, panel variabel.

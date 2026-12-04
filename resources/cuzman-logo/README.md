# Logo Cuzman

## Isi

- `svg/cuzman-icon.svg`: ikon utama (master), dipakai untuk ukuran 48 px ke atas
- `svg/cuzman-icon-small.svg`: versi sederhana untuk 32 px ke bawah (satu gelombang, lebih tebal)
- `svg/cuzman-icon-macos.svg`: ikon dengan margin standar macOS
- `svg/cuzman-logo-horizontal-light.svg` / `-dark.svg`: ikon + tulisan, untuk latar terang dan gelap
- `png/`: ikon PNG 16 sampai 1024 px
- `electron/`: file siap salin ke project Electron

## Pasang di aplikasi Electron (api-client)

Salin isi folder `electron/` ke root project, timpa file bawaan template:

```
build/icon.png     macOS & Linux (1024 px, margin macOS)
build/icon.ico     Windows (16 sampai 256 px)
build/icon.icns    macOS
resources/icon.png ikon jendela saat development & Linux
```

electron-builder otomatis membaca folder `build/`. Ikon jendela di `src/main/index.ts`:

```ts
import icon from '../../resources/icon.png?asset'
```

lalu tambahkan `icon` ke opsi `BrowserWindow`, misalnya `...(process.platform === 'linux' ? { icon } : {})`.

## Warna

| Nama | Hex | Dipakai untuk |
|---|---|---|
| Coral | #C9503A | latar ikon |
| Krem | #FFF8F5 | sayap depan, gelombang dalam |
| Coral muda | #F6CFC3 | lipatan sayap |
| Gema | #E99A85 | gelombang luar |
| Arang | #141110 | latar gelap |

## Tulisan

Space Grotesk Bold, jarak huruf -3%. File logo horizontal memuat font dari Google Fonts, jadi tampil benar di browser.
Untuk dibuka di Figma, Illustrator, atau dicetak, pasang dulu font Space Grotesk di komputer.

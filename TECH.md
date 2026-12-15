# TECH.md: Stack dan Aturan Teknis IHC
 
Keputusan stack: D-20. Aturan proyek ada di `CLAUDE.md`.
 
## Stack
 
| Bagian | Pilihan |
|---|---|
| Runtime | Node.js LTS aktif, minimal 22 (syarat SvelteKit 3). Versi dikunci di `.nvmrc`. |
| Framework | SvelteKit 3, Svelte 5 (runes), TypeScript strict |
| Database | MySQL 8.4 LTS, InnoDB, `utf8mb4` |
| ORM dan migrasi | Drizzle ORM + drizzle-kit, driver `mysql2` |
| Auth | Better Auth (email + password, sesi). Role dan scope di tabel sendiri. |
| UI | shadcn-svelte (Bits UI + Tailwind CSS 4), ikon `@lucide/svelte`, toast `svelte-sonner` |
| Form | Form shadcn-svelte: formsnap + sveltekit-superforms 3 + zod 4 |
| Tabel | Data Table shadcn-svelte + `@tanstack/table-core` |
| Ekspor Excel | `write-excel-file` (D-81) |
| Test | Vitest (unit dan integrasi DB), Playwright (alur utama) |
| Lint dan format | ESLint (typescript-eslint, eslint-plugin-svelte), Prettier (+ plugin svelte dan tailwind), svelte-check |
| Deploy | `@sveltejs/adapter-node` |
| Package manager | pnpm. Versi semua dependency dikunci lewat `pnpm-lock.yaml`. |
 
## Setup awal (sekali)
 
1. `npx sv create` → SvelteKit minimal, TypeScript, add-on: `tailwindcss`, `eslint`, `prettier`, `vitest`, `playwright`, `drizzle` (mysql + mysql2, tanpa Docker), `better-auth`, `sveltekit-adapter` (node).
2. `npx shadcn-svelte@latest init`, lalu tambah komponen lewat `npx shadcn-svelte@latest add <nama>`.
3. Lengkapi script di bagian Perintah dan aturan ESLint di bagian Lint.
 
## Perintah
 
| Tujuan | Perintah |
|---|---|
| Install | `pnpm install` |
| DB lokal | MySQL 8.4 terpasang di mesin (tanpa Docker). Buat database `ihc` dan `ihc_test`, lalu isi `.env`. |
| Dev | `pnpm dev` |
| Typecheck | `pnpm check` |
| Lint | `pnpm lint` |
| Format | `pnpm format` |
| Test unit dan integrasi | `pnpm test:unit` |
| Test satu file | `pnpm vitest run path/to/file.test.ts` |
| Test e2e | `pnpm test:e2e` |
| Buat migrasi | `pnpm db:generate` |
| Jalankan migrasi | `pnpm db:migrate` |
| Zip untuk Hostinger | `pnpm zip:hostinger` → `local-data/cam-ohis-ihc-hostinger.zip`, termasuk perubahan yang belum di-commit. Variabel di bagian Environment wajib diisi di Hostinger sebelum build. |
 
Selesai = `pnpm check && pnpm lint && pnpm test:unit` lulus.
`drizzle-kit push` hanya untuk DB lokal sekali pakai. DB bersama selalu lewat generate + migrate.
 
## Struktur folder
 
```
src/
  hooks.server.ts                # sesi Better Auth → locals.user, wajib login untuk (app)
  routes/
    (auth)/login/
    (app)/kunjungan/ stok/ obat/ pic/ admin/
  lib/
    components/ui/               # shadcn-svelte, hanya lewat CLI
    components/shared/
    features/<fitur>/            # account, catalog, inventory, purchasing, stock-request, stock-return, patient, encounter, dispensing, procedure, letter, pic, notification
      components/                # komponen Svelte milik fitur
      schema.ts                  # zod, dipakai client dan server
      constants.ts               # status dan jenis transaksi
      service.server.ts          # aturan bisnis, transaksi
      repository.server.ts       # query Drizzle
      *.test.ts
    integrations/medicalcitra/
      types.ts                   # tipe internal: McuSummary, dll
      client.server.ts           # HTTP asli, map field kontrak → tipe internal
      mock.server.ts             # data dummy
      index.server.ts            # pilih asli/mock dari MEDICALCITRA_MODE
    server/
      db/index.ts                # koneksi mysql2 + drizzle
      db/schema/<fitur>.ts
      auth.ts                    # konfigurasi Better Auth
      authz.ts                   # requireRole, requireScope
      audit.ts
      document-number.ts         # nomor dokumen per perusahaan per hari (D-79)
      errors.ts                  # AppError dan turunannya; data perusahaan lain memakai OutOfScopeError (D-88)
      http-errors.ts             # AppError → HTTP error di load dan endpoint, mencatat akses yang ditolak
    format.ts                    # tanggal, angka, rupiah
drizzle/                         # migrasi hasil drizzle-kit
e2e/                             # Playwright
```
 
Nama folder di `routes/` adalah URL yang dilihat user, jadi memakai bahasa Indonesia. Selain itu memakai bahasa Inggris.
 
## SvelteKit
 
- Svelte 5 runes saja: `$state`, `$derived`, `$props`, `$effect`. Tidak ada `export let`, `$:`, atau store baru.
- `+page.server.ts`: `load` dan form actions. Hanya parse input, cek akses, panggil service.
- Login dicek di `hooks.server.ts`. Role dan scope dicek di setiap `load`, setiap action, dan setiap `+server.ts`. Jangan mengandalkan `+layout.server.ts` untuk proteksi, karena form action tidak melewati layout load.
- Kode yang menyentuh DB, secret, atau medicalcitra hanya di `*.server.ts` atau `lib/server/`.
- Semua mutasi lewat form action + superforms. Endpoint `+server.ts` hanya untuk kebutuhan JSON atau isi file (foto obat, D-78) yang tidak bisa lewat form.
- Query yang tidak saling bergantung dalam satu `load` dijalankan dengan `Promise.all`.
 
## Database (MySQL + Drizzle)
 
Penamaan dan tipe:
- Tabel snake_case jamak (`ihc_encounters`), kolom snake_case. Properti Drizzle camelCase dengan opsi `casing: 'snake_case'`.
- PK: `bigint unsigned auto_increment`. Tabel Better Auth mengikuti schema hasil generate-nya.
- ID dari medicalcitra (`patient_id`, `company_id`) disimpan sebagai `varchar(64)` tanpa foreign key.
- Waktu: `datetime(3)` dalam UTC. Koneksi `mysql2` memakai `timezone: 'Z'`. Konversi ke Asia/Jakarta hanya saat ditampilkan.
- Tanggal kalender tanpa jam (kedaluwarsa, tanggal faktur): `date` dalam mode string `YYYY-MM-DD`, supaya tidak bergeser zona waktu.
- Foto: `mediumblob` di tabelnya sendiri, maksimal 200 KB setelah dikompres di browser (D-78). Daftar tidak memilih kolom isinya.
- Uang: `decimal(15,2)`. Tidak pernah `float` atau `double`. Perhitungan di SQL atau di `lib/money.ts` dalam integer sen.
- Jumlah stok: `int` dalam satuan dasar item (D-47).
- Status: `varchar(32)` dengan nilai dari `constants.ts`.
- Master tidak dihapus. Pakai `is_active`.
- Baris yang dibuat lewat aplikasi menyimpan `created_at` dan `created_by`. Tabel yang bisa diedit punya `updated_at` dan `updated_by`. Tidak ada `deleted_at`; pakai `is_active` atau kolom batal (D-77).
- Dokumen yang dilihat orang (kunjungan, surat, permintaan stok, retur, penerimaan) punya kolom `number` unik, misalnya `KJ-CMP-001-20261213-0007` (bagian kode adalah ID perusahaan, D-80). Nomor dibuat lewat `lib/server/document-number.ts` di transaksi yang sama dengan dokumennya. URL, judul, dan cetakan memakai nomor ini, bukan id (D-79).
 
Query:
- Pakai query builder SQL-like (`select`, `innerJoin`, `leftJoin`). Jangan pakai Relational Queries, karena API-nya berubah di Drizzle v1.
- Tidak ada query atau panggilan HTTP di dalam loop. Ambil sekaligus dengan JOIN atau `inArray()`.
- Daftar memakai paginasi di server dan hanya memilih kolom yang dipakai.
- Semua daftar, termasuk ledger dan audit log, memakai nomor halaman (OFFSET) lewat `lib/list-query.ts`, karena user memilih nomor halaman.
- MySQL tidak punya `RETURNING`. Pakai `$returningId()`, lalu select jika butuh baris lengkap.
- Setiap foreign key dan kolom filter daftar diberi index di migrasi yang sama.
 
Transaksi:
- Fungsi repository menerima `db` atau `tx` sebagai argumen pertama, supaya bisa dipanggil di dalam transaksi.
- Service yang mengubah lebih dari satu tabel membungkusnya dengan `db.transaction()`.
- Stok: `inventory_ledger` adalah sumber kebenaran. `inventory_balances` (item, lokasi, batch) diperbarui di transaksi yang sama, setelah barisnya dikunci dengan `.for('update')`. Lokasi adalah gudang farmasi CAM atau klinik IHC (D-41). Batch hanya diisi untuk item dengan penanda wajib batch (D-48).
- Ada test yang memastikan saldo `inventory_balances` sama dengan SUM ledger.
 
## Auth
 
- Better Auth hanya untuk login dan sesi. Pendaftaran publik dimatikan (`emailAndPassword.disableSignUp: true`).
- Akun dibuat oleh Admin IHC lewat server.
- Role disimpan di tabel `user_roles` (satu baris per user per role). Scope (perusahaan, klinik) disimpan di `user_role_scopes` yang merujuk baris `user_roles`, jadi scope melekat ke pasangan user+role, bukan ke user (D-40).
- Akses dicek lewat `lib/server/authz.ts` secara berpasangan: role yang dibutuhkan aksi, dan scope milik role itu. Scope dari role lain milik user yang sama tidak dihitung.
- Jika Drizzle v1 yang terpasang, pakai adapter `@better-auth/drizzle-adapter/relations-v2`.
 
## UI
 
- Komponen hanya dari shadcn-svelte. Dilarang memasang library UI lain.
- `lib/components/ui/` hanya diubah lewat CLI atau untuk token tema. Variasi dibuat di `lib/components/shared/`.
- Form: `Form.Field` shadcn-svelte, `superValidate` di server, schema zod dari `features/<fitur>/schema.ts`.
- Tabel besar (stok, ledger, kunjungan): paginasi, sort, dan filter di server. TanStack hanya untuk tampilan.
- Warna, jarak, dan radius dari token tema. Tanpa kode hex, nilai arbitrer Tailwind, atau inline style.
- Setiap halaman data punya state loading, kosong, dan error.
- Setiap tabel punya kolom `No.` dan, jika ada aksi, kolom `Aksi` berisi tombol ikon + teks. Nama dan nomor bukan link. Isi tabel rata tengah (`layout.css`).
- Tabel daftar memakai `ListTable`: jumlah baris di kiri atas, nomor halaman di kanan bawah, dan tabel lebar menggulung di dalam tabelnya. Form tambah dan edit milik halaman daftar tampil lewat `FormDialog`. Halaman dengan lebih dari satu tabel daftar memberi awalan parameter URL per tabel lewat `listParam` (misalnya `harga.cari`).
- Setiap halaman daftar punya tombol Excel dan PDF lewat `ExportButtons`. Kolomnya ditulis sekali di `features/<fitur>/report.server.ts`, lalu didaftarkan di `routes/(app)/laporan/[jenis=report]/report-sources.server.ts` dengan role dan pembaca query yang sama dengan daftarnya (D-81). Setiap unduhan dicatat di audit log lewat `openReport` (D-88).
- Setiap aksi yang mengubah data dikonfirmasi, dan hasilnya tampil sebagai toast di kanan atas: form lewat `actionForm`, tombol lewat `ActionButton` atau `ReasonDialog`.
- Warna status lewat `StatusBadge`, warna tombol lewat `tone`. Keduanya dari token tema.
- Judul halaman lewat `PageHeader`, tanpa kalimat penjelasan. Filter halaman lewat `FilterMenu` di kanan judul, filter tanggal lewat `DateHead` di kepala kolom.
- Format lewat `lib/format.ts`: `Intl` dengan locale `id-ID`, zona `Asia/Jakarta`, mata uang IDR.
 
## Lint
 
Aturan ESLint yang wajib error:
- `no-await-in-loop`
- `no-console`
- `@typescript-eslint/no-explicit-any`
- `@typescript-eslint/no-non-null-assertion`
- `@typescript-eslint/ban-ts-comment`
- `no-restricted-imports`:
  - di `src/routes/**`: larang `**/repository.server` dan `$lib/server/db/**`
  - di semua file: larang library UI lain (`@heroui/*`, `@mui/*`, `flowbite-svelte`, `@skeletonlabs/*`)
  - larang import `repository.server` dari luar folder fiturnya sendiri (override per folder fitur)
 
`no-await-in-loop` tidak menangkap `Promise.all(items.map(...))`. Karena itu setiap repository daftar punya test jumlah query: hasil untuk 1 baris dan 50 baris harus memakai jumlah query yang sama (hitung lewat logger Drizzle).
 
## Test
 
- Unit: service (transisi status, perhitungan stok, aturan akses).
- Integrasi: repository terhadap database `ihc_test` (`TEST_DATABASE_URL`). Setiap test berjalan di transaksi yang di-rollback.
- E2E: check-in → asesmen → SOAP → dispensing → stok berkurang. Login PIC tidak melihat SOAP.
- Data test hanya dummy.
 
## Environment
 
| Variabel | Isi |
|---|---|
| `DATABASE_URL` | Koneksi MySQL |
| `BETTER_AUTH_SECRET` | Secret sesi |
| `BETTER_AUTH_URL` | URL aplikasi |
| `MEDICALCITRA_MODE` | `mock` atau `live` |
| `MEDICALCITRA_API_URL` | URL API ringkasan (D-38) |
| `MEDICALCITRA_API_KEY` | Kunci API server-ke-server |
| `TEST_DATABASE_URL` | Koneksi MySQL khusus test integrasi (`ihc_test`) |
| `SEED_PASSWORD` | Password akun dari `pnpm db:seed`, termasuk superadmin pertama (D-46) |
 
`.env` tidak pernah di-commit. Contohnya di `.env.example` tanpa nilai asli.
 
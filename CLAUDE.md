# Aplikasi IHC (bagian dari CAM OHIS)
 
Aplikasi klinik perusahaan (In House Clinic) milik CAM, lengkap dengan stok obat.
Data pasien disimpan di aplikasi IHC (D-59). medicalcitra.com hanya dibaca untuk ringkasan MCU.
 
Stack, perintah, struktur folder, dan aturan teknis: @TECH.md
 
## Scope
 
| Status | Isi | Folder |
|---|---|---|
| DIBANGUN (D-36) | Kunjungan IHC, farmasi dan stok, akun PIC dengan ringkasan, adapter dan mock API ringkasan | `docs/modul/` |
| FASE BERIKUTNYA (D-37) | K3L, Finance/invoice, dashboard analitik, portal PIC penuh | `docs/modul-nanti/` |
| KONTEKS | Modul milik medicalcitra.com dan klinikcam.com | `docs/konteks/` |
 
Bangun hanya isi `docs/modul/`. Sebelum mengerjakan fitur, baca file modulnya dan file gap-nya di `docs/gap/`.
 
## Dokumen
 
- Keputusan: `docs/06-keputusan.md`. Jangan implementasi yang berstatus OPEN atau PROPOSED. Tanya dulu.
- Aturan bisnis: `docs/03-aturan-bisnis.md`
- Kontrak API medicalcitra: `docs/kontrak-api/ringkasan-ihc.md`
- Roadmap: `docs/roadmap.md`
- Kondisi sistem saat ini: `docs/07-as-is.md`
 
## Aturan domain
 
1. IHC tidak menyimpan kredensial akun perusahaan dan tidak login ke medicalcitra atas nama akun perusahaan (BR-027).
2. Semua akses ke medicalcitra lewat `lib/integrations/medicalcitra/`. Mock hanya ada di folder itu.
3. Stok hanya berubah lewat satu fungsi posting ledger, di dalam transaksi DB (BR-018).
4. Setiap pemakaian obat/BHP/tindakan menyimpan snapshot harga dan encounter_id (FR-INV-032).
5. Setiap entitas berstatus punya satu peta transisi di `constants.ts` fiturnya. Status hanya berubah lewat fungsi transisinya.
6. Data final tidak ditimpa. Koreksi dibuat sebagai addendum atau versi baru dengan alasan dan pelaku.
7. Otorisasi dicek di server pada setiap load, action, dan endpoint, termasuk scope perusahaan dan klinik.
8. Jangan memakai data pasien asli. Hanya data dummy.
 
## Arsitektur
 
Alur: route → service → repository.
 
- Route: parse input, cek akses, panggil service. Tanpa logika bisnis.
- Service: aturan bisnis dan transaksi.
- Repository: query DB saja. Tanpa aturan bisnis.
- Komponen UI tidak mengakses DB dan tidak memanggil medicalcitra langsung.
- Fitur lain dipakai lewat service-nya. Tidak ada import ke repository fitur lain.
 
Prinsip desain:
 
- Satu file, satu tanggung jawab. Nama file yang butuh kata "dan", "utils", atau "helpers" tanda harus dipecah.
- Interface hanya dibuat jika sudah ada 2 implementasi nyata. Saat ini hanya klien medicalcitra (asli dan mock).
- Tanpa DI container, tanpa base repository generik, tanpa class jika fungsi sudah cukup.
- Duplikasi 2 kali masih boleh. Abstraksi dibuat di kemunculan ketiga.
- Jangan menambah dependency di luar `TECH.md` tanpa bertanya.
 
## Kode
 
- Validasi input di batas sistem (form, request, response API eksternal) dengan zod.
- Status dan jenis transaksi memakai konstanta, bukan string lepas.
- Pakai early return. Maksimal 3 tingkat nesting.
- Error lewat `lib/server/errors.ts`. Jangan menelan error. Pesan ke user berbahasa Indonesia tanpa detail teknis.
- Nama di kode, DB, dan API internal memakai bahasa Inggris. Teks UI dan URL memakai bahasa Indonesia.
 
| Istilah domain | Nama di kode |
|---|---|
| pasien | patient |
| perusahaan | company |
| kunjungan IHC | ihcEncounter |
| asesmen perawat | nursingAssessment |
| catatan SOAP | soapNote |
| obat | medication |
| BHP | bhpItem |
| tindakan | procedure |
| ledger stok | inventoryLedger |
| saldo stok | inventoryBalance |
| lokasi stok | inventoryLocation |
| penyerahan obat | dispensing |
| ringkasan MCU | mcuSummary |
 
## Gaya kerja
 
- Kerjakan yang diminta saja. Jangan menambah fitur, opsi, atau abstraksi "untuk nanti".
- Komentar hanya untuk menjelaskan alasan, bukan mengulang apa yang dilakukan kode.
- Jangan membuat file .md baru (README, SUMMARY, NOTES) kecuali diminta.
- Jangan meninggalkan `console.log`, kode mati, atau TODO tanpa ID GAP/D.
- Laporan akhir maksimal 5 baris: apa yang berubah, file yang disentuh, hasil check/lint/test, keputusan yang dibutuhkan.
- Sebutkan ID (FR, BR, AC, D, GAP) di pesan commit.
 
## Konvensi ID
 
BR aturan bisnis, FR-<MODUL> kebutuhan, AC acceptance criteria, ERR kasus error, D keputusan, GAP celah, KT tes kontrak API. Kode modul yang dibangun: IHC, INV, PIC.
 
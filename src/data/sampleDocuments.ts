import type { SourceDocument } from '../types/agents.ts';

export const SAMPLE_FOCUS_QUESTION =
  'Susun ringkasan eksekutif kesiapan peluncuran NusantaraPay Enterprise, identifikasi seluruh perbedaan angka anggaran, jadwal, dan kebutuhan SDM antar-dokumen, serta berikan rekomendasi tindak lanjut bagi direksi.';

export const SAMPLE_DOCUMENTS: SourceDocument[] = [
  {
    id: 'doc-sample-1',
    label: 'Dokumen A',
    title: 'Notulen Rapat Direksi — Ekspansi NusantaraPay Enterprise',
    content: `Tanggal Rapat: 12 Oktober 2026
Pimpinan Rapat: Hendra Wijaya (CEO)
Peserta: Raka Pratama (VP Product), Siti Rahma (CFO), Nadia Lestari (VP Sales), Dimas Kusuma (Engineering Lead)

Ringkasan Pembahasan & Keputusan:
1. Direksi menyetujui inisiatif peluncuran komersial platform B2B "NusantaraPay Enterprise" pada kuartal pertama tahun depan.
2. Total anggaran ekspansi dan pengembangan produk yang disepakati dalam rapat adalah sebesar Rp 4,2 miliar (mencakup pengembangan sistem inti, pemasaran B2B, dan infrastruktur cloud awal).
3. Target tanggal peluncuran resmi (go-live) ditetapkan pada 15 Januari 2027.
4. Untuk mengejar target tersebut, VP Product Raka Pratama mengusulkan dan rapat menyetujui perekrutan 6 engineer backend baru paling lambat akhir November 2026.
5. Tim Sales melaporkan sudah ada 18 perusahaan B2B yang berminat mengikuti fase pilot awal dengan proyeksi nilai transaksi bulanan rata-rata Rp 1,8 miliar per klien.
6. Keputusan tindak lanjut: Divisi Keuangan diminta memfinalisasi pencairan termin pertama paling lambat 25 Oktober 2026.`,
  },
  {
    id: 'doc-sample-2',
    label: 'Dokumen B',
    title: 'Laporan Keuangan & Revisi Anggaran Q3 2026',
    content: `Tanggal Terbit: 20 Oktober 2026
Penyusun: Siti Rahma (CFO) — Divisi Keuangan & Perencanaan Strategis

Catatan Realisasi dan Batas Anggaran:
1. Berdasarkan evaluasi arus kas kuartal III 2026, batas maksimal anggaran (budget cap) yang dapat dialokasikan perusahaan untuk proyek NusantaraPay Enterprise adalah Rp 3,6 miliar, turun dari estimasi awal akibat kenaikan beban operasional.
2. Biaya infrastruktur cloud pada Q3 2026 mengalami lonjakan sebesar +22% dibandingkan periode yang sama tahun lalu (YoY), sehingga diperlukan optimasi arsitektur server sebelum skala enterprise dibuka penuh.
3. Mengingat kebijakan efisiensi kas hingga Q2 2027, divisi keuangan menetapkan pembatasan rekrutmen non-kritis. Proyek NusantaraPay Enterprise hanya diizinkan merekrut maksimal 3 engineer baru pada periode Q4 2026.
4. Proyeksi titik impas (break-even point) produk NusantaraPay Enterprise diperkirakan tercapai pada Q4 2027 apabila tingkat retensi klien pilot mencapai minimal 80%.
5. Cadangan kas operasional perusahaan saat ini berada pada level aman untuk 14 bulan ke depan, dengan syarat tidak ada pembengkakan anggaran proyek di luar plafon Rp 3,6 miliar.`,
  },
  {
    id: 'doc-sample-3',
    label: 'Dokumen C',
    title: 'Ringkasan Audit Teknis & Survei Kesiapan Klien Pilot',
    content: `Tanggal Laporan: 28 Oktober 2026
Penyusun: Dimas Kusuma (Engineering Lead) & Nadia Lestari (VP Sales)

Temuan Teknis:
1. Lingkungan API sandbox dan modul integrasi bank ditargetkan selesai pada 20 Desember 2026.
2. Setelah sandbox selesai, tim keamanan independen mewajibkan uji penetrasi (penetration testing) dan perbaikan celah selama 3 minggu penuh. Dengan jadwal tersebut, tanggal peluncuran publik yang realistis adalah 10 Februari 2027 (bukan pertengahan Januari 2027).
3. Audit beban server menunjukkan arsitektur cloud saat ini belum mendukung auto-scaling penuh untuk transaksi puncak akhir bulan tanpa peningkatan alokasi DevOps.

Temuan Survei Calon Klien B2B:
1. Survei dilakukan terhadap 25 calon klien B2B di sektor ritel, logistik, dan manufaktur. Dari jumlah tersebut, 18 perusahaan telah menandatangani Letter of Intent (LoI) sebagai klien pilot awal, sementara 7 perusahaan lainnya masih dalam tahap evaluasi internal.
2. Dua fitur yang dinyatakan sebagai syarat wajib oleh 92% responden sebelum migrasi sistem pembayaran adalah: rekonsiliasi faktur otomatis (automated reconciliation) dan autentikasi SSO enterprise.
3. Sebanyak 64% responden juga meminta dukungan SLA uptime minimal 99,9% dengan tim dukungan teknis 24/7.`,
  },
];

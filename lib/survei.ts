// Formulir pengumpulan data manusia (Bab 4.5): teks butir dan perhitungan yang dipakai klien dan server.
// Butir SUS dari Lampiran 1 (Tabel 22) naskah; indikator rubrik dari Tabel 6.

export const SUS_BUTIR = [
  "Saya berpikir akan menggunakan sistem ini lagi.",
  "Saya merasa sistem ini rumit untuk digunakan.",
  "Saya merasa sistem ini mudah digunakan.",
  "Saya membutuhkan bantuan dari orang lain atau teknisi dalam menggunakan sistem ini.",
  "Saya merasa fitur-fitur sistem ini berjalan dengan semestinya.",
  "Saya merasa ada banyak hal yang tidak konsisten (tidak serasi) pada sistem ini.",
  "Saya merasa orang lain akan memahami cara menggunakan sistem ini dengan cepat.",
  "Saya merasa sistem ini membingungkan.",
  "Saya merasa tidak ada hambatan dalam menggunakan sistem ini.",
  "Saya perlu membiasakan diri terlebih dahulu sebelum menggunakan sistem ini.",
] as const;

export const SUS_SKALA = ["Sangat tidak setuju", "Tidak setuju", "Ragu-ragu", "Setuju", "Sangat setuju"] as const;

export const SUS_TUGAS = [
  "Isi formulir ide dengan satu ide contoh, lalu jalankan analisis.",
  "Baca laporan kelayakan yang dihasilkan sistem.",
  "Temukan satu syarat POJK yang belum dipenuhi ide tersebut menurut laporan.",
] as const;

export const KATEGORI_SUS = [
  "Mahasiswa yang pernah menyusun rencana usaha",
  "Calon pendiri startup",
  "Lainnya",
] as const;

/** Skor SUS standar (Brooke, 1996): butir ganjil (x-1), butir genap (5-x), jumlah dikali 2,5. Null bila tidak lengkap. */
export function skorSus(j: unknown): number | null {
  if (!Array.isArray(j) || j.length !== 10) return null;
  const x = j.map(Number);
  if (x.some((v) => !Number.isInteger(v) || v < 1 || v > 5)) return null;
  return x.reduce((n, v, i) => n + (i % 2 === 0 ? v - 1 : 5 - v), 0) * 2.5;
}

export const RUBRIK_INDIKATOR: { kode: string; dimensi: string; teks: string }[] = [
  { kode: "D1a", dimensi: "D1 Pasar dan permintaan", teks: "Penyaluran LPBBTI di wilayah sasaran tumbuh selama 2021 sampai 2025." },
  { kode: "D1b", dimensi: "D1 Pasar dan permintaan", teks: "Ukuran segmen penerima dana tersedia dalam data resmi." },
  { kode: "D1c", dimensi: "D1 Pasar dan permintaan", teks: "Ada pembeda yang jelas dari penyelenggara berizin." },
  { kode: "D2a", dimensi: "D2 Model bisnis dan keuangan", teks: "Sebanyak 5 blok inti BMC terisi tanpa saling bertentangan." },
  { kode: "D2b", dimensi: "D2 Model bisnis dan keuangan", teks: "Ada arus pendapatan berulang." },
  { kode: "D2c", dimensi: "D2 Model bisnis dan keuangan", teks: "Komponen biaya utama dapat ditutup oleh arus pendapatan." },
  { kode: "D2d", dimensi: "D2 Model bisnis dan keuangan", teks: "Rencana modal dan SDM memenuhi syarat aturan." },
  { kode: "D3a", dimensi: "D3 Regulasi dan risiko", teks: "Model usaha termasuk kegiatan yang diizinkan peraturan." },
  { kode: "D3b", dimensi: "D3 Regulasi dan risiko", teks: "Risiko gagal bayar memiliki rencana penanganan." },
  { kode: "D3c", dimensi: "D3 Regulasi dan risiko", teks: "Perlindungan data pengguna memiliki rencana penanganan." },
];

export const SKALA_RELEVANSI = ["Tidak relevan", "Kurang relevan", "Relevan", "Sangat relevan"] as const;
export const SKALA_LIKERT4 = ["Sangat tidak setuju", "Tidak setuju", "Setuju", "Sangat setuju"] as const;
export const PRAKTISI = ["Dee Ferdinand", "Evander Franklin Gunawan"] as const;
export const KELAS = ["Layak", "Layak Bersyarat", "Tidak Layak"] as const;
export const ASPEK_ENTITAS = [
  { kode: "relevansi", teks: "Isi laporan relevan dengan kondisi entitas ini." },
  { kode: "kelengkapan", teks: "Laporan memuat aspek pasar, model bisnis, dan regulasi yang perlu diperiksa." },
  { kode: "kewajaran", teks: "Skor dan kelas yang diberikan sistem wajar." },
  { kode: "kegunaan", teks: "Laporan berguna sebagai bahan pemeriksaan awal kelayakan." },
] as const;

export type JenisSurvei = "sus" | "praktisi_rubrik" | "praktisi_entitas_kelas" | "praktisi_entitas_nilai" | "pendiri_mulai" | "pendiri";
export const JENIS_SURVEI: JenisSurvei[] = ["sus", "praktisi_rubrik", "praktisi_entitas_kelas", "praktisi_entitas_nilai", "pendiri_mulai", "pendiri"];

export interface EntitasPraktisi {
  kode: string;
  ringkasan: string;
  id_sesi: string;
}

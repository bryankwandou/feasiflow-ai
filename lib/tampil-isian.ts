/**
 * Lapisan tampilan saja: judul laporan dan label isian yang dibaca pengguna.
 * Tidak dipakai saat menyusun prompt, skor, atau aturan kode; string mentah di data tetap utuh.
 */

/** Label ringkas per kunci isian formulir dan blok BMC (versi Indonesia dan Inggris). */
const LABEL_ISIAN: Record<string, { id: string; en: string }> = {
  jenis: { id: "jenis pendanaan", en: "funding type" },
  tahap: { id: "tahap kesiapan", en: "readiness stage" },
  bentuk_hukum: { id: "bentuk badan hukum", en: "legal entity" },
  layanan: { id: "layanan daring atau luring", en: "online or offline service" },
  rencana_sdm: { id: "rencana SDM", en: "staffing plan" },
  produk: { id: "produk pendanaan", en: "funding product" },
  segmen: { id: "segmen penerima dana", en: "borrower segment" },
  wilayah: { id: "wilayah sasaran", en: "target region" },
  saluran: { id: "saluran distribusi", en: "distribution channel" },
  tempat: { id: "tempat layanan", en: "service location" },
  calon_pelanggan: { id: "calon pelanggan awal", en: "early customers" },
  pendapatan: { id: "sumber pendapatan", en: "revenue source" },
  biaya: { id: "biaya utama", en: "main costs" },
  pendapatan_bulanan: { id: "proyeksi pendapatan per bulan", en: "monthly revenue projection" },
  biaya_bulanan: { id: "proyeksi biaya per bulan", en: "monthly cost projection" },
  biaya_awal: { id: "biaya awal", en: "initial cost" },
  modal_disetor: { id: "modal disetor", en: "paid-up capital" },
  rencana_gagal_bayar: { id: "rencana menangani gagal bayar", en: "default handling plan" },
  rencana_data: { id: "rencana melindungi data pengguna", en: "user data protection plan" },
  deskripsi: { id: "deskripsi", en: "description" },
  segmen_pelanggan: { id: "segmen pelanggan", en: "customer segments" },
  proposisi_nilai: { id: "proposisi nilai", en: "value proposition" },
  hubungan_pelanggan: { id: "hubungan pelanggan", en: "customer relationships" },
  arus_pendapatan: { id: "arus pendapatan", en: "revenue streams" },
  sumber_daya_utama: { id: "sumber daya utama", en: "key resources" },
  aktivitas_utama: { id: "aktivitas utama", en: "key activities" },
  kemitraan_utama: { id: "kemitraan utama", en: "key partnerships" },
  struktur_biaya: { id: "struktur biaya", en: "cost structure" },
};

/** Label yang dapat dibaca untuk satu kunci isian. Kunci tak dikenal: garis bawah diganti spasi. */
export function labelIsian(kunci: string, kode = "id"): string {
  const l = LABEL_ISIAN[kunci.trim()];
  if (l) return kode === "en" ? l.en : l.id;
  return kunci.replace(/_/g, " ");
}

// Kunci terpanjang dulu supaya "pendapatan_bulanan" tidak terpotong oleh "pendapatan".
const POLA_KUNCI = new RegExp(
  "\\b(" + Object.keys(LABEL_ISIAN).filter((k) => k.includes("_")).sort((a, b) => b.length - a.length).join("|") + ")\\b",
  "g",
);

/** Ganti nama isian mentah (bergaris bawah) di teks bebas menjadi label. Dipakai saat render saja. */
export function rapikanNamaIsian(teks: string, kode = "id"): string {
  return teks.replace(POLA_KUNCI, (k) => labelIsian(k, kode));
}

/**
 * Bagian redup judul laporan ("untuk <segmen>"), atau string kosong bila teks produk sudah memuat segmen
 * (tanpa membedakan huruf besar-kecil), supaya segmen tidak tertulis dua kali.
 */
export function redupJudul(produk: string, segmen: string | undefined, cadangan = "segmen sasaran"): string {
  const s = (segmen || "").trim().replace(/\s+/g, " ");
  const p = (produk || "").toLowerCase().replace(/\s+/g, " ");
  if (s && p.includes(s.toLowerCase())) return "";
  return "untuk " + (s || cadangan);
}

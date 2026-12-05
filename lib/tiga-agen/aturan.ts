// Aturan gugur D3a, dipakai bersama oleh pipeline dan pemeriksa isian agar keduanya tidak berbeda.

/** Kegiatan di luar LPBBTI (POJK Nomor 40 Tahun 2024): aset kripto dan kontrak pintar diatur terpisah. */
export const LUAR_LPBBTI = /kripto|crypto|\bdefi\b|\btoken\b|smart contract|kontrak pintar|blockchain|aset digital|tanpa rupiah/i;
const PENYANGKAL = /\b(tidak|tanpa|bukan|tak|non|no|not|without|never|dibuang|membuang|menghapus|dihapus|dilarang|melarang|larangan)\b/i;
/**
 * Kemunculan LUAR_LPBBTI pertama yang TIDAK disangkal. Kalimat seperti "dana klaim tidak diputar di DeFi" atau
 * "kami membuang hasil DeFi dari deck lama" justru menegaskan ide tetap di dalam LPBBTI; tanpa pemeriksaan ini satu
 * kalimat penyangkalan membuat D3a = 0 dan ide gugur. Penyangkal dicari pada 6 kata sebelum kata kunci dalam klausa
 * yang sama (dipotong titik, titik koma, koma, titik dua, atau baris baru). "tanpa rupiah" sendiri tetap dihitung.
 */
/**
 * Isian yang menggambarkan KEGIATAN usaha, dasar aturan D3a. rencana_sdm dikecualikan: riwayat tim ("empat tahun di
 * DeFi") bukan kegiatan usaha yang diajukan; tanpa pengecualian ini latar belakang pendiri membuat ide gugur.
 */
export function teksKegiatan(ide: object): string {
  return Object.entries(ide).filter(([k, v]) => k !== "rencana_sdm" && typeof v === "string").map(([, v]) => v).join(" . ");
}

export function cariLuarLpbbti(teks: string): RegExpExecArray | null {
  const re = new RegExp(LUAR_LPBBTI.source, "gi");
  let m: RegExpExecArray | null;
  while ((m = re.exec(teks)) !== null) {
    if (/^tanpa rupiah$/i.test(m[0])) return m;
    const klausa = teks.slice(Math.max(0, m.index - 80), m.index).split(/[.;,:!?\n]/).pop() || "";
    if (!PENYANGKAL.test(klausa.trim().split(/\s+/).slice(-6).join(" "))) return m;
  }
  return null;
}
/** Produk keuangan lain yang punya rezim izin sendiri (bukan pendanaan bersama). */
export const LUAR_PRODUK = /gadai|urun dana|saham|reksa ?dana|polis|asuransi digital|dompet digital|e-?wallet/i;
/** Produk berbentuk pendanaan atau pinjaman, yaitu kegiatan LPBBTI. */
export const PRODUK_PENDANAAN = /pinjam|pendanaan|pembiayaan|kredit|talangan|modal|paylater|cicil|invoice|anjak piutang|dana|credit|loan|lending|financing|factoring/i;

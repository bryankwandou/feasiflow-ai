// Penetapan D2d oleh kode (Tabel 7 naskah) dan penyusunan skor tampilan 1-100 (skor dinamis v2).
// Aturan posisi dalam pita mengikuti skor_dinamis.py / Lampiran 11; kelas tetap dari skor diskret.

import { d1a, d1bResmi, d2c, d2d, d3, dariBukti, dariPita, skorDinamis, type Ind, type Tingkat } from "./skor-dinamis";
import { AMBANG_MODAL_MILIAR, RUBRIK, type Ide, type Indikator, type SkorIndikator } from "./tipe";

/** Ambang bawaan (ide baru dari formulir web): Rp25 miliar, POJK 40/2024 Pasal 7. */
export const MODAL_MINIMUM_MILIAR = AMBANG_MODAL_MILIAR;

/**
 * Rezim syarat modal disetor saat pendaftaran entitas (parameter evaluasi tersembunyi dari model, seperti "saring").
 * Naskah 4.1: Rp2,5 miliar menurut POJK 77/POJK.01/2016, atau Rp25 miliar sejak POJK 10/POJK.05/2022.
 * Tanpa parameter = ide baru = Rp25 miliar menurut POJK 40/2024 Pasal 7.
 */
export type RezimModal = "pojk77_2016" | "pojk10_2022" | "pojk40_2024";
export const AMBANG_REZIM: Record<RezimModal, { miliar: number; dasar: string }> = {
  pojk77_2016: { miliar: 2.5, dasar: "POJK Nomor 77/POJK.01/2016" },
  pojk10_2022: { miliar: 25, dasar: "POJK Nomor 10/POJK.05/2022" },
  pojk40_2024: { miliar: AMBANG_MODAL_MILIAR, dasar: "POJK Nomor 40 Tahun 2024 Pasal 7" },
};
/** Tanggal berlaku POJK 10/POJK.05/2022 (diundangkan dan berlaku 4 Juli 2022). Pendaftaran sebelum tanggal ini memakai POJK 77/2016. */
export const BERLAKU_POJK10_2022 = "2022-07-04";

/** Rezim dari badan permintaan: rezim_modal (nama rezim) atau tanggal_daftar (YYYY-MM-DD). Nilai tidak sah diabaikan. */
export function bacaRezimModal(p: { rezim_modal?: unknown; tanggal_daftar?: unknown } | null | undefined): RezimModal | undefined {
  if (!p || typeof p !== "object") return undefined;
  const r = typeof p.rezim_modal === "string" ? p.rezim_modal.trim().toLowerCase() : "";
  if (r && r in AMBANG_REZIM) return r as RezimModal;
  const t = typeof p.tanggal_daftar === "string" ? p.tanggal_daftar.trim() : "";
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(t);
  if (m && !Number.isNaN(Date.parse(m[0]))) return m[0] < BERLAKU_POJK10_2022 ? "pojk77_2016" : "pojk10_2022";
  return undefined;
}

export const ambangModal = (rezim?: RezimModal) => AMBANG_REZIM[rezim ?? "pojk40_2024"];

/**
 * Angka dari isian bebas ("25", "25,5", "Rp25 miliar", "Rp2,5 M", "500 juta", "Rp 2.500.000.000"). Satuan bawaan sesuai isian.
 * Angka >= 1.000.000 tanpa satuan ditafsir rupiah penuh lalu dikonversi ke satuan isian.
 */
export function bacaAngka(s: string | undefined, satuan: "miliar" | "juta"): number | null {
  const t = (s || "").toLowerCase().trim();
  if (!t) return null;
  const m = /(\d+(?:[.,]\d+)*)/.exec(t.replace(/rp\.?\s?/g, ""));
  if (!m) return null;
  let a = m[1];
  // "1.500" atau "2.500.000.000" = ribuan; "2,5" = desimal; "2,500,000,000" = ribuan gaya Inggris.
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(a)) a = a.replace(/\./g, "").replace(",", ".");
  else if (/^\d{1,3}(,\d{3}){2,}(\.\d+)?$/.test(a)) a = a.replace(/,/g, "");
  else a = a.replace(",", ".");
  let n = Number(a);
  if (!Number.isFinite(n)) return null;
  const ke: Record<string, number> = { triliun: 1e12, miliar: 1e9, juta: 1e6, ribu: 1e3, rupiah: 1 };
  const sisa = t.slice(t.indexOf(m[1]) + m[1].length);
  const kata = /^\s*(triliun|miliar|milyar|juta|ribu|jt|m|t|rb)\b/.exec(sisa)?.[1] ?? /(triliun|miliar|milyar|juta|ribu)/.exec(t)?.[1];
  const tertulis = kata && ({ milyar: "miliar", m: "miliar", jt: "juta", t: "triliun", rb: "ribu" } as Record<string, string>)[kata] || kata;
  if (tertulis && ke[tertulis]) n = (n * ke[tertulis]) / ke[satuan];
  else if (n >= 1e6) n = n / ke[satuan]; // rupiah penuh tanpa satuan
  return n;
}

const NEG = /\b(belum|tidak|tak|tanpa|bukan|akan\s+(merekrut|direkrut|dibentuk|membentuk|ditunjuk|menunjuk|mengangkat|diangkat|disusun|dicari|mencari)|rencana\s+merekrut|masih\s+dicari)\b/;
const AFIRMASI = /\b(sudah|telah|ada|memiliki|punya|tersedia|dibentuk|ditunjuk)\b|\d/;
const KATA_SDM = {
  direksi: /\bdireksi\b|\bdirektur\b/,
  ahliTI: /ahli\s+(ti|it|teknologi(\s+informasi)?)\b|\bteknologi\s+informasi\b/,
  audit: /audit(or)?\s+internal|internal\s+audit|fungsi\s+audit|unit\s+audit|satuan\s+(kerja\s+)?audit/,
} as const;
const ANGKA_KATA: Record<string, number> = { se: 1, seorang: 1, satu: 1, dua: 2, tiga: 3, empat: 4, lima: 5, enam: 6, tujuh: 7 };
const JUMLAH_DIREKSI = /(\d+|seorang|satu|dua|tiga|empat|lima|enam|tujuh)\s*(orang|anggota|direktur)/;

export type Sdm = { direksi: boolean; ahliTI: boolean; audit: boolean; jumlahDireksi?: number };

/**
 * Syarat SDM dari centang formulir atau teks bebas; null bila isian kosong.
 * Kalimat negatif ("belum ada", "tidak ada", "tanpa", "belum memiliki", "akan merekrut") membuat syarat yang disebut tidak terpenuhi;
 * negasi di depan daftar ("belum ada direksi, tenaga ahli TI, dan audit internal") berlaku untuk seluruh butir daftar.
 * Direksi: jumlah eksplisit di bawah 2 orang tidak memenuhi (Pasal 196); tanpa jumlah tetap dianggap disebut.
 */
export function bacaSdm(ide: Ide): Sdm | null {
  const t = (ide.rencana_sdm || "").trim();
  if (!t) return null;
  const hasil: Sdm = { direksi: false, ahliTI: false, audit: false };
  const klausa = t.toLowerCase().split(/[.;\n]|\b(?:tetapi|namun|sedangkan|tapi|sementara)\b/);
  for (const k of klausa) {
    let warisNeg = false;
    for (const seg of k.split(/,|\bdan\b|\bserta\b|\//)) {
      const s = seg.trim();
      if (!s) continue;
      const neg = NEG.exec(s);
      const kunci = (Object.keys(KATA_SDM) as (keyof typeof KATA_SDM)[]).filter((x) => KATA_SDM[x].test(s));
      let negatif: boolean;
      if (neg) negatif = true;
      else negatif = warisNeg && !AFIRMASI.test(s);
      for (const x of kunci) {
        if (negatif) continue;
        if (x === "direksi") {
          const j = JUMLAH_DIREKSI.exec(s);
          const n = j ? (/^\d+$/.test(j[1]) ? Number(j[1]) : ANGKA_KATA[j[1]]) : undefined;
          if (n !== undefined) hasil.jumlahDireksi = Math.max(hasil.jumlahDireksi ?? 0, n);
          if (n !== undefined && n < 2) continue;
        }
        hasil[x] = true;
      }
      // Negasi di depan kata kunci ("belum ada direksi, ...") diwariskan ke butir daftar berikutnya.
      if (neg) {
        const posKunci = Math.min(...kunci.map((x) => s.search(KATA_SDM[x])).filter((i) => i >= 0), Infinity);
        warisNeg = neg.index < posKunci || !kunci.length;
      } else if (!negatif) warisNeg = false;
    }
  }
  return hasil;
}

/**
 * D2d (Tabel 7): modal disetor >= ambang rezim dan syarat SDM (Pasal 52, 196, 200).
 * 100 = keduanya; 50 = salah satu; 0 = tidak ada; modal atau SDM tidak diketahui = 50 (bukti terbatas).
 */
export function skorD2d(ide: Ide, rezim?: RezimModal): SkorIndikator & { modal: number | null; sdm: Sdm | null; ambang: number } {
  const modal = bacaAngka(ide.modal_disetor, "miliar");
  const sdm = bacaSdm(ide);
  const a = ambangModal(rezim);
  const syarat = `syarat Rp${a.miliar.toLocaleString("id-ID")} miliar (${a.dasar})`;
  const sumber = rezim && rezim !== "pojk40_2024" ? `${a.dasar}; POJK Nomor 40 Tahun 2024` : "POJK Nomor 40 Tahun 2024";
  if (modal === null || sdm === null) {
    const kurang = [
      modal === null ? (ide.modal_disetor || "").trim() ? "modal disetor tidak terbaca" : "modal disetor kosong" : "",
      sdm === null ? "rencana SDM kosong" : "",
    ].filter(Boolean).join(" dan ");
    return { skor: 50, bukti: `Isian ${kurang}; ${syarat}. (ditetapkan kode: bukti terbatas)`, sumber, modal, sdm, ambang: a.miliar };
  }
  const modalOk = modal >= a.miliar;
  const direksiKurang = !sdm.direksi && sdm.jumlahDireksi !== undefined && sdm.jumlahDireksi < 2;
  const kurangSdm = [
    !sdm.direksi && (direksiKurang ? `direksi paling sedikit 2 orang (tertulis ${sdm.jumlahDireksi} orang)` : "direksi"),
    !sdm.ahliTI && "tenaga ahli TI",
    !sdm.audit && "audit internal",
  ].filter(Boolean) as string[];
  const sdmOk = kurangSdm.length === 0;
  const skor = (modalOk && sdmOk ? 100 : modalOk || sdmOk ? 50 : 0) as 0 | 50 | 100;
  const bukti =
    `Modal disetor Rp${modal.toLocaleString("id-ID")} miliar ${modalOk ? "memenuhi" : "di bawah"} ${syarat}; ` +
    (sdmOk ? "rencana SDM memuat direksi, tenaga ahli TI, dan audit internal (POJK 40/2024 Pasal 52, 196, 200)" : "rencana SDM belum memuat " + kurangSdm.join(", ")) +
    ". (ditetapkan kode dari isian formulir)";
  return { skor, bukti, sumber, modal, sdm, ambang: a.miliar };
}

/** Proyeksi isian 17 (juta rupiah): rasio pendapatan/biaya dan BEP = biaya awal / (pendapatan - biaya) per bulan. */
export function proyeksi(ide: Ide): { R?: number; bep?: number | null } {
  const p = bacaAngka(ide.pendapatan_bulanan, "juta");
  const b = bacaAngka(ide.biaya_bulanan, "juta");
  const a = bacaAngka(ide.biaya_awal, "juta");
  if (p === null || b === null || b <= 0) return {};
  const R = p / b;
  const bep = a !== null && p > b ? +(a / (p - b)).toFixed(1) : a !== null ? null : undefined;
  return { R, bep };
}

export interface MasukanDinamis {
  ide: Ide;
  skor: Record<Indikator, SkorIndikator>;
  statistik?: { tumbuh: number; tumbuhNasional: number; sumber: string } | null;
  gudang?: Map<string, { tingkat: number; jalur: string; terbit?: string }>;
  /** Jumlah unsur rencana dan teks rencana untuk D3b dan D3c. */
  unsur?: Partial<Record<"D3b" | "D3c", { n: number; teks: string }>>;
  /** Sumber tingkat 1 yang berlaku selain Statistik LPBBTI (untuk D1b tingkat 100). */
  nTingkat1?: number;
  /** Rezim syarat modal saat pendaftaran entitas; tanpa nilai = Rp25 miliar (POJK 40/2024). */
  rezimModal?: RezimModal;
}

const URL = /https?:\/\/[^\s)\]>"'`]+/;

/** Skor tampilan 1-100 per indikator dan S dinamis. Kelasnya dijamin identik dengan kelas diskret. */
export function hitungDinamis(m: MasukanDinamis) {
  const lv = Object.fromEntries(RUBRIK.map((i) => [i, m.skor[i].skor])) as Record<Ind, Tingkat>;
  const d = {} as Record<Ind, number>;
  const info = new Set<Ind>();
  const adaGudang = !!m.gudang && m.gudang.size > 0;

  d.D1a = dariPita(lv.D1a, lv.D1a === 0 ? 0 : lv.D1a === 50 ? 0.5 : 1);
  if (m.statistik && m.statistik.tumbuhNasional > 0) {
    d.D1a = d1a(lv.D1a, m.statistik.tumbuh, m.statistik.tumbuhNasional);
    info.add("D1a");
  }
  for (const i of ["D1b", "D1c", "D2a", "D2b"] as const) {
    const al = ((m.skor[i].sumber || "").match(URL) || [""])[0].replace(/[.,;]+$/, "");
    const k = adaGudang && al && m.gudang!.has(al) ? 1 : 0;
    const terbatas = /bukti terbatas|tidak dinilai|diturunkan/i.test(m.skor[i].bukti || "");
    d[i] = dariBukti(lv[i], k, adaGudang, terbatas);
    if (adaGudang) info.add(i);
  }
  if (lv.D1b === 100 && m.nTingkat1 !== undefined) {
    d.D1b = d1bResmi(m.nTingkat1);
    info.add("D1b");
  }
  const pr = proyeksi(m.ide);
  d.D2c = d2c(lv.D2c, pr.R, pr.bep ?? undefined);
  if (d.D2c !== dariPita(lv.D2c, lv.D2c === 0 ? 0 : lv.D2c === 50 ? 0.5 : 1)) info.add("D2c");

  const x = skorD2d(m.ide, m.rezimModal);
  if (lv.D2d === 100) d.D2d = 100;
  else if (lv.D2d === 0) d.D2d = 1;
  else if (x.modal !== null && x.sdm) {
    d.D2d = d2d(x.modal, x.sdm.direksi, x.sdm.ahliTI, x.sdm.audit, x.ambang);
    info.add("D2d");
  } else d.D2d = 50;

  d.D3a = lv.D3a === 100 ? 100 : lv.D3a === 0 ? 1 : 50;
  for (const i of ["D3b", "D3c"] as const) {
    const u = m.unsur?.[i];
    d[i] = d3(lv[i], u?.n ?? (lv[i] === 100 ? 2 : 1), /\d/.test(u?.teks || ""));
    if (lv[i] !== 0 && u) info.add(i);
  }
  const r = skorDinamis(lv, d, info);
  return {
    indikator: d as Record<Indikator, number>,
    S: r.S,
    S_diskret: r.S_diskret,
    berinformasi: RUBRIK.filter((i) => info.has(i)) as Indikator[],
    bep_bulan: pr.bep ?? null,
  };
}

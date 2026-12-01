// Penyimpanan formulir survei di Postgres (Neon), tabel feasiflow_survei. Hanya dipakai di server.
// Tanpa DATABASE_URL (lokal) baris disimpan di memori supaya alur formulir tetap dapat diuji.

import { neon } from "@neondatabase/serverless";
import entitasBerkas from "@/data/survei-praktisi-entitas.json";
import {
  ASPEK_ENTITAS, KATEGORI_SUS, KELAS, PRAKTISI, RUBRIK_INDIKATOR, skorSus,
  type EntitasPraktisi, type JenisSurvei, JENIS_SURVEI,
} from "./survei";

const alamatDb = () => process.env.DATABASE_URL || process.env.POSTGRES_URL || "";
// cache: "no-store" wajib: Next menyimpan jawaban fetch, sehingga kueri yang sama mengembalikan data lama.
const sql = () => neon(alamatDb(), { fetchOptions: { cache: "no-store" } });

export interface BarisSurvei { id: string; jenis: JenisSurvei; data: Record<string, unknown>; uji: boolean; dibuat: string }
const memori: BarisSurvei[] = [];

let siap: Promise<void> | null = null;
function siapkan() {
  if (!siap) {
    siap = (async () => {
      await sql()`CREATE TABLE IF NOT EXISTS feasiflow_survei (
        id text PRIMARY KEY,
        jenis text NOT NULL,
        data jsonb NOT NULL,
        uji boolean NOT NULL DEFAULT false,
        dibuat timestamptz NOT NULL DEFAULT now()
      )`;
      await sql()`CREATE INDEX IF NOT EXISTS feasiflow_survei_jenis ON feasiflow_survei (jenis, dibuat)`;
    })().catch((e) => { siap = null; throw e; });
  }
  return siap;
}

const idBaru = () => "sv_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 8);

export async function simpanSurvei(jenis: JenisSurvei, data: Record<string, unknown>, uji: boolean): Promise<BarisSurvei> {
  const b: BarisSurvei = { id: idBaru(), jenis, data, uji, dibuat: new Date().toISOString() };
  if (!alamatDb()) { memori.push(b); return b; }
  await siapkan();
  const r = await sql()`INSERT INTO feasiflow_survei (id, jenis, data, uji) VALUES (${b.id}, ${jenis}, ${JSON.stringify(data)}::jsonb, ${uji})
    RETURNING dibuat`;
  return { ...b, dibuat: new Date(r[0].dibuat as string).toISOString() };
}

export async function ambilSurvei(id: string): Promise<BarisSurvei | null> {
  if (!alamatDb()) return memori.find((b) => b.id === id) || null;
  await siapkan();
  const r = await sql()`SELECT * FROM feasiflow_survei WHERE id = ${id}`;
  return (r[0] as BarisSurvei) || null;
}

export async function daftarSurvei(o: { jenis?: string; denganUji?: boolean }): Promise<BarisSurvei[]> {
  const jenis = o.jenis && JENIS_SURVEI.includes(o.jenis as JenisSurvei) ? o.jenis : "";
  if (!alamatDb()) return memori.filter((b) => (!jenis || b.jenis === jenis) && (o.denganUji || !b.uji));
  await siapkan();
  const semua = !!o.denganUji;
  return (await sql()`SELECT * FROM feasiflow_survei WHERE (${jenis}::text = '' OR jenis = ${jenis}::text) AND (${semua}::boolean OR uji = false)
    ORDER BY dibuat`) as BarisSurvei[];
}

// ── berkas entitas praktisi ─────────────────────────────────────────────────
export function entitasPraktisi(): EntitasPraktisi[] {
  const e = (entitasBerkas as { entitas?: EntitasPraktisi[] }).entitas;
  return Array.isArray(e) ? e.filter((x) => x && x.kode && x.ringkasan) : [];
}

// ── pemeriksaan isian ─────────────────────────────────────────────────────
type Hasil = { ok: true; data: Record<string, unknown> } | { ok: false; galat: string };
const teks = (v: unknown, maks = 600) => String(v ?? "").replace(/[\u0000-\u001f]+/g, " ").trim().slice(0, maks);
const bulat = (v: unknown, min: number, maks: number) => { const n = Number(v); return Number.isInteger(n) && n >= min && n <= maks ? n : null; };
const menit = (v: unknown) => { if (v === "" || v == null) return null; const n = Number(v); return Number.isFinite(n) && n >= 0 && n <= 6000 ? Math.round(n * 10) / 10 : NaN; };
const idSesi = (v: unknown) => teks(v, 120).replace(/^.*\/analyze\//, "").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 80);

function praktisi(d: Record<string, unknown>): { ok: true; nama: string; jabatan: string } | { ok: false; galat: string } {
  const pilih = teks(d.praktisi, 80);
  const nama = (PRAKTISI as readonly string[]).includes(pilih) ? pilih : teks(d.nama_lain, 120);
  if (!nama) return { ok: false, galat: "Nama praktisi wajib diisi." };
  const jabatan = teks(d.jabatan, 200);
  if (!jabatan) return { ok: false, galat: "Jabatan saat ini wajib diisi." };
  return { ok: true, nama, jabatan };
}

function sus10(j: unknown): { ok: true; jawaban: number[]; skor: number } | { ok: false; galat: string } {
  const s = skorSus(j);
  if (s === null) return { ok: false, galat: "Kesepuluh pernyataan SUS wajib dijawab dengan angka 1 sampai 5." };
  return { ok: true, jawaban: (j as unknown[]).map(Number), skor: s };
}

/** Memeriksa dan merapikan isian setiap jenis formulir. Skor SUS dan durasi dihitung di sini, bukan di peramban. */
export async function periksaSurvei(jenis: JenisSurvei, d: Record<string, unknown>, uji: boolean): Promise<Hasil> {
  if (jenis === "sus") {
    if (d.setuju !== true) return { ok: false, galat: "Persetujuan wajib dicentang." };
    const nama = teks(d.nama, 120);
    if (!nama) return { ok: false, galat: "Nama atau inisial wajib diisi." };
    const kategori = teks(d.kategori, 80);
    if (!(KATEGORI_SUS as readonly string[]).includes(kategori)) return { ok: false, galat: "Pilih kategori responden." };
    const s = sus10(d.jawaban);
    if (!s.ok) return s;
    return { ok: true, data: {
      nama, kategori, kategori_lain: kategori === "Lainnya" ? teks(d.kategori_lain, 120) : "", setuju: true,
      id_sesi: idSesi(d.id_sesi), jawaban_tugas3: teks(d.jawaban_tugas3, 1500), jawaban: s.jawaban, skor_sus: s.skor,
    } };
  }
  if (jenis === "praktisi_rubrik") {
    const p = praktisi(d);
    if (!p.ok) return p;
    const masuk = (d.nilai && typeof d.nilai === "object" ? d.nilai : {}) as Record<string, { skor?: unknown; komentar?: unknown }>;
    const nilai: Record<string, { skor: number; komentar: string }> = {};
    for (const ind of RUBRIK_INDIKATOR) {
      const s = bulat(masuk[ind.kode]?.skor, 1, 4);
      if (s === null) return { ok: false, galat: `Relevansi ${ind.kode} wajib dipilih (1 sampai 4).` };
      nilai[ind.kode] = { skor: s, komentar: teks(masuk[ind.kode]?.komentar, 1000) };
    }
    return { ok: true, data: { praktisi: p.nama, jabatan: p.jabatan, nilai, saran: teks(d.saran, 3000) } };
  }
  if (jenis === "praktisi_entitas_kelas") {
    const ent = entitasPraktisi();
    if (!ent.length) return { ok: false, galat: "Formulir entitas belum dibuka." };
    const p = praktisi(d);
    if (!p.ok) return p;
    const masuk = (d.kelas && typeof d.kelas === "object" ? d.kelas : {}) as Record<string, unknown>;
    const kelas: Record<string, string> = {};
    const alasan = (d.alasan && typeof d.alasan === "object" ? d.alasan : {}) as Record<string, unknown>;
    const alasanBersih: Record<string, string> = {};
    for (const e of ent) {
      const k = teks(masuk[e.kode], 40);
      if (!(KELAS as readonly string[]).includes(k)) return { ok: false, galat: `Kelas untuk entitas ${e.kode} wajib dipilih.` };
      kelas[e.kode] = k;
      alasanBersih[e.kode] = teks(alasan[e.kode], 1000);
    }
    return { ok: true, data: { praktisi: p.nama, jabatan: p.jabatan, kelas, alasan: alasanBersih } };
  }
  if (jenis === "praktisi_entitas_nilai") {
    const kunci = await ambilSurvei(teks(d.kunci, 60));
    if (!kunci || kunci.jenis !== "praktisi_entitas_kelas" || kunci.uji !== uji) return { ok: false, galat: "Bagian 1 belum dikirim atau kodenya tidak dikenal." };
    const masuk = (d.nilai && typeof d.nilai === "object" ? d.nilai : {}) as Record<string, Record<string, unknown>>;
    const nilai: Record<string, Record<string, unknown>> = {};
    for (const e of entitasPraktisi()) {
      const m = masuk[e.kode] || {};
      const baris: Record<string, unknown> = {};
      for (const a of ASPEK_ENTITAS) {
        const s = bulat(m[a.kode], 1, 4);
        if (s === null) return { ok: false, galat: `Nilai ${a.kode} untuk entitas ${e.kode} wajib dipilih (1 sampai 4).` };
        baris[a.kode] = s;
      }
      const mp = menit(m.menit_pemula), mb = menit(m.menit_berpengalaman);
      if (Number.isNaN(mp) || Number.isNaN(mb)) return { ok: false, galat: `Perkiraan menit untuk entitas ${e.kode} tidak sah.` };
      nilai[e.kode] = { ...baris, menit_pemula: mp, menit_berpengalaman: mb, id_sesi: e.id_sesi, komentar: teks(m.komentar, 1000) };
    }
    return { ok: true, data: { kunci: kunci.id, praktisi: kunci.data.praktisi, kelas_bagian1: kunci.data.kelas, nilai, saran: teks(d.saran, 3000) } };
  }
  if (jenis === "pendiri_mulai") {
    if (d.setuju !== true) return { ok: false, galat: "Persetujuan tertulis wajib dicentang." };
    const nama = teks(d.nama, 120);
    if (!nama) return { ok: false, galat: "Nama wajib diisi sebagai tanda persetujuan." };
    return { ok: true, data: { nama, setuju: true, mulai: new Date().toISOString() } };
  }
  if (jenis === "pendiri") {
    const kunci = await ambilSurvei(teks(d.kunci, 60));
    if (!kunci || kunci.jenis !== "pendiri_mulai" || kunci.uji !== uji) return { ok: false, galat: "Tekan Mulai terlebih dahulu." };
    const s = sus10(d.jawaban);
    if (!s.ok) return s;
    const m = menit(d.menit_manual);
    if (Number.isNaN(m)) return { ok: false, galat: "Perkiraan lama pemeriksaan manual tidak sah." };
    const mulai = String(kunci.data.mulai || kunci.dibuat);
    return { ok: true, data: {
      kunci: kunci.id, nama: kunci.data.nama, mulai, selesai: new Date().toISOString(),
      durasi_detik: Math.round((Date.now() - new Date(mulai).getTime()) / 1000),
      id_sesi: idSesi(d.id_sesi), jawaban: s.jawaban, skor_sus: s.skor,
      catatan_kegunaan: teks(d.catatan_kegunaan, 3000), menit_manual: m,
    } };
  }
  return { ok: false, galat: "Jenis formulir tidak dikenal." };
}

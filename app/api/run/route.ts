import { NextResponse } from "next/server";
import { jalankan } from "@/lib/tiga-agen/pipeline";
import { kunci } from "@/lib/tiga-agen/gemini";
import type { HasilAnalisis, Ide } from "@/lib/tiga-agen/tipe";
import { mulai, tuntas, gagal, tandaiDitolak, cariHasilSama, simpanSalinan } from "@/lib/tiga-agen/simpan";
import { denganLog } from "@/lib/tiga-agen/log";
import { VERSI, VERSI_PROMPT } from "@/lib/tiga-agen/prompt";
import { hitungSkor } from "@/lib/tiga-agen/kelas";
import { bacaIde, jawabanKlarifikasi, periksaIsian } from "@/lib/tiga-agen/pemeriksa-isian";
import { bacaRezimModal } from "@/lib/tiga-agen/dinamis";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 300;

/** JSON dengan kunci terurut dan tanpa nilai kosong, untuk memastikan dua isian 100 persen sama. */
function kanonik(v: unknown): string {
  if (Array.isArray(v)) return "[" + v.map(kanonik).join(",") + "]";
  if (v && typeof v === "object") {
    return "{" + Object.keys(v as object).filter((k) => (v as Record<string, unknown>)[k] !== undefined).sort()
      .map((k) => JSON.stringify(k) + ":" + kanonik((v as Record<string, unknown>)[k])).join(",") + "}";
  }
  return JSON.stringify(v);
}

/**
 * Hasil lama hanya dipakai ulang bila diverifikasi ulang: isian 100 persen sama, sidik prompt dan rubrik sama dengan
 * versi yang berjalan, skor dan kelas yang dihitung ulang dari skor indikator sama dengan yang tersimpan, dan
 * pemeriksaan terakhir setiap fase (A1, A2, A3) lolos. Satu syarat gagal berarti analisis baru dijalankan.
 */
function verifikasiUlang(ide: Ide, ideLama: Ide, h: HasilAnalisis): boolean {
  if (kanonik(ide) !== kanonik(ideLama)) return false;
  if (kanonik(h.versi_prompt?.sha256) !== kanonik(VERSI_PROMPT.sha256)) return false;
  if (!h.skor) return false;
  const u = hitungSkor(h.skor);
  if (u.kelas !== h.kelas || u.gugur !== !!h.aturan_gugur) return false;
  if (h.dinamis?.S_diskret != null && Math.abs(u.S - h.dinamis.S_diskret) > 0.05) return false;
  const akhir: Record<string, boolean> = {};
  for (const p of h.pemeriksaan || []) akhir[p.fase] = p.lolos;
  if (akhir["A3 ulang"] !== undefined) akhir.A3 = akhir["A3 ulang"];
  return ["A1", "A2", "A3"].every((f) => akhir[f] === true);
}

// Antrian: batasi jumlah analisis yang berjalan bersamaan per instans.
const MAKS = Number(process.env.MAX_CONCURRENT_RUNS ?? 4);
let aktif = 0;

export async function POST(request: Request) {
  if (!kunci()) {
    return NextResponse.json({ error: "GEMINI_API_KEY belum diatur" }, { status: 500 });
  }
  let body: { params?: Partial<Ide> & { saring?: unknown }; sessionId?: string; putaran?: number };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Badan permintaan bukan JSON" }, { status: 400 });
  }
  const p = body.params || {};
  // Isian tersembunyi untuk evaluasi; tidak masuk ide sehingga tidak pernah dikirim ke model.
  const saring = Array.isArray(p.saring) ? p.saring.map(String) : undefined;
  // Skenario black-box injeksi: laman uji yang dibaca lebih dulu (maks. 3, hanya http/https; alamat pribadi tetap ditolak alat).
  const lu = (p as { laman_uji?: unknown }).laman_uji;
  const lamanUji = Array.isArray(lu) ? lu.map(String).filter((a) => /^https?:\/\//.test(a)).slice(0, 3) : undefined;
  // Rezim syarat modal saat pendaftaran entitas (rezim_modal atau tanggal_daftar), tersembunyi dari model; tanpa nilai = Rp25 miliar.
  const rezimModal = bacaRezimModal(p as Record<string, unknown>);
  let ide = bacaIde(p);
  for (const k of ["produk", "segmen", "wilayah", "saluran", "pendapatan", "deskripsi"] as const) ide[k] = ide[k] || "";
  const sessionId = String(body.sessionId || `sf_${Date.now()}`).replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 80) || `sf_${Date.now()}`;

  // Agen pemeriksa isian (anti-GIGO), sama dengan route satu-agen dan pembanding. Isian kosong, pendek, atau acak
  // ditolak di sini oleh lapis kode, tanpa memanggil Gemini, dan alasannya dicatat ke feasiflow_log.
  const gerbang = await denganLog(sessionId, VERSI, () => periksaIsian(ide, body.putaran));
  if (gerbang.status === "perlu_klarifikasi") {
    const j = jawabanKlarifikasi(gerbang);
    if ("pesan" in j) await tandaiDitolak(sessionId, ide, j.pesan + ": " + (j.isian_gagal || []).join(", "));
    return NextResponse.json({ ...j, session_id: sessionId });
  }
  if (!ide.produk || !ide.deskripsi) {
    return NextResponse.json({ error: "Parameter tidak lengkap: produk dan deskripsi wajib diisi" }, { status: 400 });
  }
  if (aktif >= MAKS) {
    return NextResponse.json(
      { queued: true, active: aktif, capacity: MAKS, message: "Sistem sibuk, Anda dalam antrian." },
      { status: 503, headers: { "Retry-After": "5" } },
    );
  }
  ide = gerbang.ide;
  // Isian yang sama persis dalam 24 jam memakai hasil tersimpan: hemat Active CPU dan token, jawaban instan,
  // hasil sama dengan analisis aslinya. Tidak berlaku untuk evaluasi (saring, laman uji, rezim modal lama)
  // dan dapat dimatikan dengan segar: true.
  const bolehPakaiUlang = !saring && !lamanUji && (!rezimModal || rezimModal === "pojk40_2024") && !(body as { segar?: unknown }).segar;
  if (bolehPakaiUlang) {
    const lama = await cariHasilSama(ide);
    if (lama && verifikasiUlang(ide, lama.ide, lama.hasil)) {
      const { penyaringan: _s, ...isi } = lama.hasil;
      const salinan = { ...isi, cpu: undefined, dipakai_ulang: { dari: lama.id, dibuat: String(lama.dibuat) } } as HasilAnalisis;
      if (await simpanSalinan(sessionId, ide, salinan)) {
        const teks = `data: ${JSON.stringify({ event: "complete", agent: "a3", progress: 100, data: salinan })}\n\n`;
        return new Response(teks, { headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache, no-transform" } });
      }
    }
  }
  // Satu id hanya dijalankan sekali: muat ulang halaman tidak memulai analisis baru.
  if (!(await mulai(sessionId, ide))) {
    return NextResponse.json({ sudah_ada: true }, { status: 409 });
  }
  aktif++;

  const enc = new TextEncoder();
  let controller!: ReadableStreamDefaultController<Uint8Array>;
  const stream = new ReadableStream<Uint8Array>({ start(c) { controller = c; } });
  let progres = 0;
  let agen = "a1";
  const kirim = (ev: Record<string, unknown>) => {
    if (typeof ev.progress === "number") progres = ev.progress;
    if (typeof ev.agent === "string") agen = ev.agent;
    try {
      controller.enqueue(enc.encode(`data: ${JSON.stringify({ progress: progres, agent: agen, ...ev })}\n\n`));
    } catch { /* klien terputus */ }
  };

  (async () => {
    // Denyut agar sambungan tidak diputus saat agen menunggu laman.
    const denyut = setInterval(() => {
      try { controller.enqueue(enc.encode(": denyut\n\n")); } catch { /* abaikan */ }
    }, 10000);
    try {
      const hasil = await denganLog(sessionId, VERSI, () => jalankan(ide, sessionId, kirim, { saring, rezimModal, lamanUji }));
      if (gerbang.catatan) hasil.periksa_isian = gerbang.catatan;
      await tuntas(sessionId, hasil);
      // Catatan penyaringan disimpan di basis data, tetapi tidak dikirim ke peramban.
      const { penyaringan: _p, ...publik } = hasil;
      kirim({ event: "complete", agent: "a3", progress: 100, data: publik });
    } catch (err) {
      await gagal(sessionId, String(err));
      kirim({ event: "agent_error", message: String(err).slice(0, 400) });
    } finally {
      clearInterval(denyut);
      aktif = Math.max(0, aktif - 1);
      try { controller.close(); } catch { /* sudah tertutup */ }
    }
  })();

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      "X-Accel-Buffering": "no",
      Connection: "keep-alive",
    },
  });
}

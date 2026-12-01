import { NextResponse } from "next/server";
import { JENIS_SURVEI, type JenisSurvei } from "@/lib/survei";
import { periksaSurvei, simpanSurvei } from "@/lib/survei-db";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Menyimpan satu isian formulir survei ke feasiflow_survei. Badan: { jenis, data, uji? }. */
export async function POST(request: Request) {
  let body: { jenis?: string; data?: Record<string, unknown>; uji?: unknown };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Badan permintaan bukan JSON" }, { status: 400 }); }
  const jenis = String(body.jenis || "") as JenisSurvei;
  if (!JENIS_SURVEI.includes(jenis)) return NextResponse.json({ error: "Jenis formulir tidak dikenal." }, { status: 400 });
  const uji = body.uji === true;
  const p = await periksaSurvei(jenis, body.data && typeof body.data === "object" ? body.data : {}, uji);
  if (!p.ok) return NextResponse.json({ error: p.galat }, { status: 400 });
  try {
    const b = await simpanSurvei(jenis, p.data, uji);
    return NextResponse.json({ ok: true, id: b.id, dibuat: b.dibuat, ...(typeof p.data.skor_sus === "number" ? { skor_sus: p.data.skor_sus } : {}) });
  } catch (e) {
    console.error("survei:", String(e).slice(0, 300));
    return NextResponse.json({ error: "Gagal menyimpan. Coba lagi." }, { status: 500 });
  }
}

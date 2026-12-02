import { NextResponse } from "next/server";
import { ambangModal, bacaRezimModal } from "@/lib/tiga-agen/dinamis";

/**
 * Membuat id sesi. Badan permintaan opsional: { rezim_modal } atau { tanggal_daftar } (juga di dalam { params }).
 * Bila sah, rezim dan ambangnya dikembalikan agar klien meneruskannya ke /api/run. Klien lama tanpa badan tetap berjalan.
 */
export async function POST(request: Request) {
  const sessionId = `sf_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  let body: Record<string, unknown> = {};
  try { body = (await request.json()) || {}; } catch { /* tanpa badan: klien lama */ }
  const p = body.params && typeof body.params === "object" ? (body.params as Record<string, unknown>) : body;
  const rezim = bacaRezimModal(p);
  if (!rezim) return NextResponse.json({ sessionId });
  const a = ambangModal(rezim);
  return NextResponse.json({ sessionId, rezim_modal: rezim, ambang_modal_miliar: a.miliar, dasar_modal: a.dasar });
}

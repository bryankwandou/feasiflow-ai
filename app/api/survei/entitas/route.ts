import { NextResponse } from "next/server";
import { ambilSurvei, entitasPraktisi } from "@/lib/survei-db";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Tautan laporan sistem per entitas, hanya setelah kelas bagian 1 terkunci (kunci = id isian bagian 1). */
export async function GET(request: Request) {
  const kunci = (new URL(request.url).searchParams.get("kunci") || "").replace(/[^a-zA-Z0-9_]/g, "").slice(0, 60);
  const b = kunci ? await ambilSurvei(kunci) : null;
  if (!b || b.jenis !== "praktisi_entitas_kelas") return NextResponse.json({ error: "Bagian 1 belum dikunci." }, { status: 403 });
  return NextResponse.json(
    { kelas: b.data.kelas, entitas: entitasPraktisi().map((e) => ({ kode: e.kode, id_sesi: e.id_sesi, tautan: "/analyze/" + encodeURIComponent(e.id_sesi) })) },
    { headers: { "Cache-Control": "no-store" } },
  );
}

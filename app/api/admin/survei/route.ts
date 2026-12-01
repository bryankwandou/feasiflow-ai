import { NextResponse } from "next/server";
import { sudahMasuk } from "@/lib/admin";
import { keCsv } from "@/lib/tiga-agen/log";
import { catatAdmin } from "@/lib/tiga-agen/simpan";
import { daftarSurvei } from "@/lib/survei-db";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Ekspor isian survei. ?format=json|csv, ?jenis=sus|praktisi_rubrik|praktisi_entitas_kelas|praktisi_entitas_nilai|pendiri_mulai|pendiri,
 * ?uji=1 untuk ikut menyertakan baris uji (default tidak). CSV meratakan kolom data satu tingkat (data.nama, data.jawaban, ...).
 */
export async function GET(request: Request) {
  if (!sudahMasuk()) return NextResponse.json({ error: "perlu masuk admin" }, { status: 401 });
  const u = new URL(request.url);
  const format = u.searchParams.get("format") === "csv" ? "csv" : "json";
  const jenis = (u.searchParams.get("jenis") || "").replace(/[^a-z_]/g, "");
  const denganUji = u.searchParams.get("uji") === "1";
  await catatAdmin("ekspor survei", request.headers.get("x-forwarded-for") || "", `${format} ${jenis || "semua"}${denganUji ? " +uji" : ""}`);
  const baris = await daftarSurvei({ jenis, denganUji });
  const nama = `feasiflow_survei_${jenis || "semua"}.${format}`;
  const kepala = { "Content-Disposition": `attachment; filename="${nama}"`, "Cache-Control": "no-store" };
  if (format === "json") return NextResponse.json(baris, { headers: kepala });
  const kolomData = Array.from(new Set(baris.flatMap((b) => Object.keys(b.data || {}))));
  const datar = baris.map((b) => ({
    id: b.id, jenis: b.jenis, uji: b.uji, dibuat: b.dibuat,
    ...Object.fromEntries(kolomData.map((k) => ["data." + k, (b.data || {})[k] ?? ""])),
  }));
  return new Response("﻿" + keCsv(datar), { headers: { ...kepala, "Content-Type": "text/csv; charset=utf-8" } });
}

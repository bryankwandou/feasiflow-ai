"use client";

import { useState } from "react";
import { RUBRIK_INDIKATOR, SKALA_RELEVANSI } from "@/lib/survei";
import { Galat, Kartu, Kerangka, Label, Skala, Terima, isian, kirimSurvei, tombol, useKirim } from "@/components/survei/Bagian";
import { IsianPraktisi, type IdentitasPraktisi } from "@/components/survei/Praktisi";

export default function FormRubrik() {
  const [id, setId] = useState<IdentitasPraktisi>({ praktisi: "", nama_lain: "", jabatan: "" });
  const [nilai, setNilai] = useState<Record<string, { skor?: number; komentar: string }>>(
    Object.fromEntries(RUBRIK_INDIKATOR.map((r) => [r.kode, { komentar: "" }])),
  );
  const [saran, setSaran] = useState("");
  const [selesai, setSelesai] = useState("");
  const k = useKirim();

  async function kirim(e: React.FormEvent) {
    e.preventDefault();
    k.setGalat("");
    const kosong = RUBRIK_INDIKATOR.find((r) => !nilai[r.kode].skor);
    if (kosong) return k.setGalat(`Relevansi ${kosong.kode} belum dipilih.`);
    k.setSibuk(true);
    const r = await kirimSurvei("praktisi_rubrik", { ...id, nilai, saran });
    k.setSibuk(false);
    if (!r.ok) return k.setGalat(r.galat);
    setSelesai(r.id);
  }

  if (selesai) return <Kerangka judul="Validasi rubrik kelayakan"><Terima judul="Terima kasih, penilaian tersimpan.">Kode isian: <span className="font-mono text-fg">{selesai}</span>.</Terima></Kerangka>;

  let dimensi = "";
  return (
    <Kerangka
      judul="Validasi rubrik kelayakan"
      pengantar={<p>Nilailah seberapa relevan setiap indikator untuk menilai kelayakan ide startup fintech lending (LPBBTI). 1 = tidak relevan, 2 = kurang relevan, 3 = relevan, 4 = sangat relevan. Komentar boleh dikosongkan.</p>}
    >
      <form onSubmit={kirim} className="space-y-5">
        <IsianPraktisi nilai={id} ubah={setId} />
        <Kartu judul="Indikator">
          <ol className="space-y-6">
            {RUBRIK_INDIKATOR.map((r) => {
              const kepala = r.dimensi !== dimensi ? (dimensi = r.dimensi) : "";
              return (
                <li key={r.kode}>
                  {kepala && <p className="mb-3 text-xs font-medium uppercase tracking-wide text-faint">{kepala}</p>}
                  <p className="mb-2 text-[15px] text-fg"><span className="font-mono text-faint">{r.kode}</span> {r.teks}</p>
                  <Skala nama={r.kode} nilai={nilai[r.kode].skor} ubah={(n) => setNilai((v) => ({ ...v, [r.kode]: { ...v[r.kode], skor: n } }))} label={SKALA_RELEVANSI} legenda={`Relevansi ${r.kode}`} />
                  <input aria-label={`Komentar ${r.kode}`} placeholder="Komentar (opsional)" value={nilai[r.kode].komentar}
                    onChange={(e) => setNilai((v) => ({ ...v, [r.kode]: { ...v[r.kode], komentar: e.target.value } }))} className={`mt-2 ${isian}`} />
                </li>
              );
            })}
          </ol>
        </Kartu>
        <Kartu>
          <Label htmlFor="saran">Saran umum untuk rubrik (opsional)</Label>
          <textarea id="saran" rows={4} value={saran} onChange={(e) => setSaran(e.target.value)} className={isian} />
        </Kartu>
        <Galat pesan={k.galat} />
        <button type="submit" disabled={k.sibuk} className={tombol}>{k.sibuk ? "Menyimpan..." : "Kirim"}</button>
      </form>
    </Kerangka>
  );
}

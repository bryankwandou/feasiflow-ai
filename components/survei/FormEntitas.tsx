"use client";

import { useEffect, useState } from "react";
import { ASPEK_ENTITAS, KELAS, SKALA_LIKERT4 } from "@/lib/survei";
import { Galat, Kartu, Kerangka, Label, Skala, Terima, isian, kirimSurvei, modeUji, tombol, useKirim } from "./Bagian";
import { IsianPraktisi, type IdentitasPraktisi } from "./Praktisi";

type Ent = { kode: string; ringkasan: string };
type Nilai = Record<string, number | string | undefined>;
const SIMPAN = "ff_survei_entitas_kunci";

export default function FormEntitas({ entitas }: { entitas: Ent[] }) {
  const [id, setId] = useState<IdentitasPraktisi>({ praktisi: "", nama_lain: "", jabatan: "" });
  const [kelas, setKelas] = useState<Record<string, string>>({});
  const [alasan, setAlasan] = useState<Record<string, string>>({});
  const [kunci, setKunci] = useState("");
  const [tautan, setTautan] = useState<{ kode: string; tautan: string }[] | null>(null);
  const [kelasTerkunci, setKelasTerkunci] = useState<Record<string, string>>({});
  const [nilai, setNilai] = useState<Record<string, Nilai>>(Object.fromEntries(entitas.map((e) => [e.kode, {}])));
  const [saran, setSaran] = useState("");
  const [selesai, setSelesai] = useState("");
  const k = useKirim();
  const kunciSimpan = SIMPAN + (modeUji() ? "_uji" : "");

  // Kunci bagian 1 disimpan di peramban, sehingga muat ulang langsung ke bagian 2 dan kelas tidak dapat diubah.
  useEffect(() => {
    try { const v = localStorage.getItem(kunciSimpan); if (v) setKunci(v); } catch { /* abaikan */ }
  }, [kunciSimpan]);
  useEffect(() => {
    if (!kunci) return;
    fetch("/api/survei/entitas?kunci=" + encodeURIComponent(kunci), { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((j) => { setTautan(j.entitas); setKelasTerkunci(j.kelas || {}); })
      .catch(() => { setKunci(""); try { localStorage.removeItem(kunciSimpan); } catch { /* abaikan */ } });
  }, [kunci, kunciSimpan]);

  async function kirimBagian1(e: React.FormEvent) {
    e.preventDefault();
    k.setGalat("");
    const kosong = entitas.find((x) => !kelas[x.kode]);
    if (kosong) return k.setGalat(`Kelas entitas ${kosong.kode} belum dipilih.`);
    if (!confirm("Setelah dikirim, kelas tidak dapat diubah dan laporan sistem akan ditampilkan. Lanjutkan?")) return;
    k.setSibuk(true);
    const r = await kirimSurvei("praktisi_entitas_kelas", { ...id, kelas, alasan });
    k.setSibuk(false);
    if (!r.ok) return k.setGalat(r.galat);
    try { localStorage.setItem(kunciSimpan, r.id); } catch { /* abaikan */ }
    setKunci(r.id);
  }

  async function kirimBagian2(e: React.FormEvent) {
    e.preventDefault();
    k.setGalat("");
    for (const x of entitas) for (const a of ASPEK_ENTITAS) if (!nilai[x.kode][a.kode]) return k.setGalat(`Nilai ${a.kode} entitas ${x.kode} belum dipilih.`);
    k.setSibuk(true);
    const r = await kirimSurvei("praktisi_entitas_nilai", { kunci, nilai, saran });
    k.setSibuk(false);
    if (!r.ok) return k.setGalat(r.galat);
    try { localStorage.removeItem(kunciSimpan); } catch { /* abaikan */ }
    setSelesai(r.id);
  }

  const ubahNilai = (kode: string, f: string, v: number | string) => setNilai((n) => ({ ...n, [kode]: { ...n[kode], [f]: v } }));

  if (selesai) return <Kerangka judul="Penilaian entitas oleh praktisi"><Terima judul="Terima kasih, kedua bagian tersimpan.">Kode isian: <span className="font-mono text-fg">{selesai}</span>.</Terima></Kerangka>;

  if (kunci && tautan) {
    return (
      <Kerangka
        judul="Bagian 2: penilaian laporan sistem"
        pengantar={<p>Kelas Anda di bagian 1 sudah terkunci (kode <span className="font-mono text-fg">{kunci}</span>). Buka laporan sistem setiap entitas, lalu nilai laporan itu. 1 = sangat tidak setuju, 4 = sangat setuju.</p>}
      >
        <form onSubmit={kirimBagian2} className="space-y-5">
          {entitas.map((x) => {
            const t = tautan.find((y) => y.kode === x.kode);
            return (
              <Kartu key={x.kode} judul={`Entitas ${x.kode}`}>
                <p className="text-[15px] text-muted">{x.ringkasan}</p>
                <p className="mt-2 text-sm text-muted">Kelas dari Anda: <span className="text-fg">{kelasTerkunci[x.kode] || "-"}</span></p>
                {t && <a href={t.tautan} target="_blank" rel="noopener" className="mt-2 inline-block text-sm underline underline-offset-2">Buka laporan sistem untuk {x.kode}</a>}
                <div className="mt-4 space-y-4">
                  {ASPEK_ENTITAS.map((a) => (
                    <div key={a.kode}>
                      <p className="mb-2 text-[15px] text-fg">{a.teks}</p>
                      <Skala nama={`${x.kode}_${a.kode}`} nilai={nilai[x.kode][a.kode] as number | undefined} ubah={(n) => ubahNilai(x.kode, a.kode, n)} label={SKALA_LIKERT4} legenda={`${a.kode} ${x.kode}`} />
                    </div>
                  ))}
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <Label htmlFor={`${x.kode}_mp`}>Perkiraan lama pemeriksaan manual oleh pemula (menit)</Label>
                      <input id={`${x.kode}_mp`} type="number" min={0} step="any" inputMode="decimal" value={(nilai[x.kode].menit_pemula as string) ?? ""} onChange={(e) => ubahNilai(x.kode, "menit_pemula", e.target.value)} className={isian} />
                    </div>
                    <div>
                      <Label htmlFor={`${x.kode}_mb`}>Oleh orang berpengalaman (menit)</Label>
                      <input id={`${x.kode}_mb`} type="number" min={0} step="any" inputMode="decimal" value={(nilai[x.kode].menit_berpengalaman as string) ?? ""} onChange={(e) => ubahNilai(x.kode, "menit_berpengalaman", e.target.value)} className={isian} />
                    </div>
                  </div>
                  <input aria-label={`Komentar ${x.kode}`} placeholder="Komentar (opsional)" value={(nilai[x.kode].komentar as string) ?? ""} onChange={(e) => ubahNilai(x.kode, "komentar", e.target.value)} className={isian} />
                </div>
              </Kartu>
            );
          })}
          <Kartu>
            <Label htmlFor="saran">Saran umum (opsional)</Label>
            <textarea id="saran" rows={4} value={saran} onChange={(e) => setSaran(e.target.value)} className={isian} />
          </Kartu>
          <Galat pesan={k.galat} />
          <button type="submit" disabled={k.sibuk} className={tombol}>{k.sibuk ? "Menyimpan..." : "Kirim bagian 2"}</button>
        </form>
      </Kerangka>
    );
  }

  return (
    <Kerangka
      judul="Bagian 1: kelas menurut praktisi"
      pengantar={<p>Baca ringkasan setiap entitas dan beri kelas menurut penilaian Anda sendiri. Hasil sistem belum ditampilkan. Setelah dikirim, kelas dikunci dan bagian 2 terbuka.</p>}
    >
      <form onSubmit={kirimBagian1} className="space-y-5">
        <IsianPraktisi nilai={id} ubah={setId} />
        {entitas.map((x) => (
          <Kartu key={x.kode} judul={`Entitas ${x.kode}`}>
            <p className="text-[15px] text-fg">{x.ringkasan}</p>
            <fieldset className="mt-4">
              <legend className="mb-1.5 text-sm text-muted">Kelas</legend>
              <div className="flex flex-wrap gap-2">
                {KELAS.map((c) => (
                  <label key={c} className={`cursor-pointer rounded-lg border px-4 py-2 text-sm transition-colors focus-within:border-fg ${kelas[x.kode] === c ? "border-fg bg-fg text-white" : "border-line bg-white text-fg hover:border-fg"}`}>
                    <input type="radio" name={`kelas_${x.kode}`} className="sr-only" checked={kelas[x.kode] === c} onChange={() => setKelas((v) => ({ ...v, [x.kode]: c }))} />
                    {c}
                  </label>
                ))}
              </div>
            </fieldset>
            <input aria-label={`Alasan ${x.kode}`} placeholder="Alasan singkat (opsional)" value={alasan[x.kode] || ""} onChange={(e) => setAlasan((v) => ({ ...v, [x.kode]: e.target.value }))} className={`mt-3 ${isian}`} />
          </Kartu>
        ))}
        <Galat pesan={k.galat} />
        <button type="submit" disabled={k.sibuk} className={tombol}>{k.sibuk ? "Menyimpan..." : "Kunci kelas dan lanjut ke bagian 2"}</button>
      </form>
    </Kerangka>
  );
}

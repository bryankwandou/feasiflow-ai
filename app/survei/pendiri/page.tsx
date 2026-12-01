"use client";

import { useEffect, useState } from "react";
import { BlokSus, Galat, Kartu, Kerangka, Label, Terima, isian, kirimSurvei, modeUji, tombol, useKirim } from "@/components/survei/Bagian";

const SIMPAN = "ff_survei_pendiri_kunci";

export default function FormPendiri() {
  const [nama, setNama] = useState("");
  const [setuju, setSetuju] = useState(false);
  const [kunci, setKunci] = useState("");
  const [idSesi, setIdSesi] = useState("");
  const [jawaban, setJawaban] = useState<(number | undefined)[]>(Array(10).fill(undefined));
  const [catatan, setCatatan] = useState("");
  const [menit, setMenit] = useState("");
  const [selesai, setSelesai] = useState("");
  const k = useKirim();
  const kunciSimpan = SIMPAN + (modeUji() ? "_uji" : "");

  useEffect(() => { try { const v = localStorage.getItem(kunciSimpan); if (v) setKunci(v); } catch { /* abaikan */ } }, [kunciSimpan]);

  async function mulai(e: React.FormEvent) {
    e.preventDefault();
    k.setGalat("");
    k.setSibuk(true);
    // Waktu mulai dicatat server saat tombol ini ditekan.
    const r = await kirimSurvei("pendiri_mulai", { nama, setuju });
    k.setSibuk(false);
    if (!r.ok) return k.setGalat(r.galat);
    try { localStorage.setItem(kunciSimpan, r.id); } catch { /* abaikan */ }
    setKunci(r.id);
  }

  async function kirim(e: React.FormEvent) {
    e.preventDefault();
    k.setGalat("");
    if (jawaban.some((x) => !x)) return k.setGalat("Kesepuluh pernyataan wajib dijawab.");
    k.setSibuk(true);
    const r = await kirimSurvei("pendiri", { kunci, id_sesi: idSesi, jawaban, catatan_kegunaan: catatan, menit_manual: menit });
    k.setSibuk(false);
    if (!r.ok) return k.setGalat(r.galat);
    try { localStorage.removeItem(kunciSimpan); } catch { /* abaikan */ }
    setSelesai(r.id);
  }

  if (selesai) return <Kerangka judul="Studi kasus calon pendiri"><Terima judul="Terima kasih, isian tersimpan.">Kode isian: <span className="font-mono text-fg">{selesai}</span>.</Terima></Kerangka>;

  if (!kunci) {
    return (
      <Kerangka
        judul="Studi kasus calon pendiri"
        pengantar={<p>Anda akan menganalisis ide fintech lending Anda sendiri dengan FeasiFlow AI, lalu menilai kegunaan sistem dan laporannya. Waktu mulai dicatat saat Anda menekan tombol Mulai.</p>}
      >
        <form onSubmit={mulai} className="space-y-5">
          <Kartu judul="Persetujuan tertulis">
            <p className="text-[15px] leading-relaxed text-fg">
              Saya bersedia mengikuti studi kasus ini secara sukarela. Saya memahami bahwa ide yang saya masukkan, hasil analisis sistem, dan jawaban saya dipakai untuk penelitian skripsi,
              disajikan tanpa identitas saya, dan saya boleh berhenti kapan saja.
            </p>
            <label className="mt-4 flex items-start gap-2 text-[15px] text-fg">
              <input type="checkbox" required checked={setuju} onChange={(e) => setSetuju(e.target.checked)} className="mt-1" /> Saya setuju.
            </label>
            <div className="mt-4">
              <Label htmlFor="nama">Nama lengkap sebagai tanda persetujuan</Label>
              <input id="nama" required value={nama} onChange={(e) => setNama(e.target.value)} className={isian} />
            </div>
          </Kartu>
          <Galat pesan={k.galat} />
          <button type="submit" disabled={k.sibuk} className={tombol}>{k.sibuk ? "Mencatat..." : "Mulai"}</button>
        </form>
      </Kerangka>
    );
  }

  return (
    <Kerangka
      judul="Studi kasus calon pendiri"
      pengantar={<p>Waktu mulai sudah tercatat (kode <span className="font-mono text-fg">{kunci}</span>). Jalankan analisis ide Anda, baca laporannya, lalu kembali ke halaman ini.</p>}
    >
      <form onSubmit={kirim} className="space-y-5">
        <Kartu judul="Analisis ide">
          <a href="/analyze" target="_blank" rel="noopener" className="text-[15px] underline underline-offset-2">Buka formulir ide di tab baru</a>
          <div className="mt-4">
            <Label htmlFor="sesi">Id sesi hasil analisis (tersalin dari alamat halaman hasil)</Label>
            <input id="sesi" value={idSesi} onChange={(e) => setIdSesi(e.target.value)} placeholder="sf_..." className={isian} />
          </div>
        </Kartu>
        <Kartu judul="Kegunaan sistem">
          <p className="mb-4 text-sm text-muted">1 = sangat tidak setuju, 2 = tidak setuju, 3 = ragu-ragu, 4 = setuju, 5 = sangat setuju.</p>
          <BlokSus jawaban={jawaban} ubah={(i, n) => setJawaban((j) => j.map((x, y) => (y === i ? n : x)))} />
        </Kartu>
        <Kartu judul="Kegunaan laporan">
          <Label htmlFor="catatan">Bagian laporan mana yang berguna atau tidak berguna bagi rencana usaha Anda, dan mengapa?</Label>
          <textarea id="catatan" rows={5} value={catatan} onChange={(e) => setCatatan(e.target.value)} className={isian} />
          <div className="mt-4">
            <Label htmlFor="menit">Perkiraan lama Anda memeriksa kelayakan yang sama secara manual (menit)</Label>
            <input id="menit" type="number" min={0} step="any" inputMode="decimal" value={menit} onChange={(e) => setMenit(e.target.value)} className={isian} />
          </div>
        </Kartu>
        <Galat pesan={k.galat} />
        <button type="submit" disabled={k.sibuk} className={tombol}>{k.sibuk ? "Menyimpan..." : "Kirim"}</button>
      </form>
    </Kerangka>
  );
}

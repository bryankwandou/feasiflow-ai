"use client";

import { useState } from "react";
import { KATEGORI_SUS, SUS_TUGAS } from "@/lib/survei";
import { BlokSus, Galat, Kartu, Kerangka, Label, Terima, isian, kirimSurvei, tombol, useKirim } from "@/components/survei/Bagian";

export default function FormSus() {
  const [nama, setNama] = useState("");
  const [kategori, setKategori] = useState("");
  const [kategoriLain, setKategoriLain] = useState("");
  const [setuju, setSetuju] = useState(false);
  const [idSesi, setIdSesi] = useState("");
  const [tugas3, setTugas3] = useState("");
  const [jawaban, setJawaban] = useState<(number | undefined)[]>(Array(10).fill(undefined));
  const [selesai, setSelesai] = useState<{ id: string; skor?: number } | null>(null);
  const k = useKirim();

  async function kirim(e: React.FormEvent) {
    e.preventDefault();
    k.setGalat("");
    if (jawaban.some((x) => !x)) return k.setGalat("Kesepuluh pernyataan wajib dijawab.");
    k.setSibuk(true);
    const r = await kirimSurvei("sus", { nama, kategori, kategori_lain: kategoriLain, setuju, id_sesi: idSesi, jawaban_tugas3: tugas3, jawaban });
    k.setSibuk(false);
    if (!r.ok) return k.setGalat(r.galat);
    setSelesai({ id: r.id, skor: r.skor_sus });
  }

  if (selesai) {
    return (
      <Kerangka judul="Kuesioner kegunaan sistem">
        <Terima judul="Terima kasih, isian tersimpan.">Kode isian Anda: <span className="font-mono text-fg">{selesai.id}</span>.</Terima>
      </Kerangka>
    );
  }

  return (
    <Kerangka
      judul="Kuesioner kegunaan sistem"
      pengantar={<p>Kerjakan tiga tugas di bawah dengan FeasiFlow AI terlebih dahulu, lalu isi formulir ini. Pengisian sekitar 10 menit setelah tugas selesai.</p>}
    >
      <form onSubmit={kirim} className="space-y-5">
        <Kartu judul="Tugas sebelum mengisi">
          <ol className="list-decimal space-y-2 pl-5 text-[15px] text-fg">
            {SUS_TUGAS.map((t, i) => (
              <li key={i}>{i === 0 ? <>{t} Buka <a href="/analyze" target="_blank" rel="noopener" className="underline underline-offset-2">formulir ide</a> di tab baru.</> : t}</li>
            ))}
          </ol>
          <div className="mt-5 space-y-4">
            <div>
              <Label htmlFor="sesi">Id sesi analisis Anda (opsional, tersalin dari alamat halaman hasil)</Label>
              <input id="sesi" value={idSesi} onChange={(e) => setIdSesi(e.target.value)} placeholder="sf_..." className={isian} />
            </div>
            <div>
              <Label htmlFor="t3">Jawaban tugas 3: syarat POJK yang belum dipenuhi</Label>
              <textarea id="t3" value={tugas3} onChange={(e) => setTugas3(e.target.value)} rows={3} className={isian} />
            </div>
          </div>
        </Kartu>

        <Kartu judul="Identitas">
          <div className="space-y-4">
            <div>
              <Label htmlFor="nama">Nama atau inisial</Label>
              <input id="nama" required value={nama} onChange={(e) => setNama(e.target.value)} className={isian} />
            </div>
            <fieldset>
              <legend className="mb-1.5 text-sm text-muted">Kategori</legend>
              <div className="space-y-2">
                {KATEGORI_SUS.map((x) => (
                  <label key={x} className="flex items-center gap-2 text-[15px] text-fg">
                    <input type="radio" name="kategori" required checked={kategori === x} onChange={() => setKategori(x)} /> {x}
                  </label>
                ))}
              </div>
              {kategori === "Lainnya" && <input aria-label="Kategori lainnya" value={kategoriLain} onChange={(e) => setKategoriLain(e.target.value)} className={`mt-2 ${isian}`} />}
            </fieldset>
            <label className="flex items-start gap-2 text-[15px] text-fg">
              <input type="checkbox" required checked={setuju} onChange={(e) => setSetuju(e.target.checked)} className="mt-1" />
              Saya bersedia mengisi kuesioner ini secara sukarela dan mengizinkan isian saya dipakai untuk penelitian skripsi tanpa menampilkan identitas saya.
            </label>
          </div>
        </Kartu>

        <Kartu judul="Pernyataan">
          <p className="mb-4 text-sm text-muted">1 = sangat tidak setuju, 2 = tidak setuju, 3 = ragu-ragu, 4 = setuju, 5 = sangat setuju.</p>
          <BlokSus jawaban={jawaban} ubah={(i, n) => setJawaban((j) => j.map((x, y) => (y === i ? n : x)))} />
        </Kartu>

        <Galat pesan={k.galat} />
        <button type="submit" disabled={k.sibuk} className={tombol}>{k.sibuk ? "Menyimpan..." : "Kirim"}</button>
      </form>
    </Kerangka>
  );
}

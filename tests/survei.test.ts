// Uji formulir survei: skor SUS (Brooke) dan pemeriksaan isian, tanpa basis data (mode memori).
import assert from "node:assert/strict";
delete process.env.DATABASE_URL;
delete process.env.POSTGRES_URL;
import { skorSus } from "../lib/survei";
import { daftarSurvei, periksaSurvei, simpanSurvei } from "../lib/survei-db";

let n = 0;
const uji = async (nama: string, f: () => void | Promise<void>) => { await f(); n++; console.log("lulus ", nama); };

(async () => {
  await uji("SUS: semua 3 = 50", () => assert.equal(skorSus(Array(10).fill(3)), 50));
  await uji("SUS: terbaik = 100", () => assert.equal(skorSus([5, 1, 5, 1, 5, 1, 5, 1, 5, 1]), 100));
  await uji("SUS: terburuk = 0", () => assert.equal(skorSus([1, 5, 1, 5, 1, 5, 1, 5, 1, 5]), 0));
  await uji("SUS: contoh campuran = 70", () => assert.equal(skorSus([4, 2, 4, 2, 4, 2, 3, 2, 4, 3]), 70));
  await uji("SUS: tidak lengkap atau di luar rentang ditolak", () => { assert.equal(skorSus([1, 2]), null); assert.equal(skorSus(Array(10).fill(6)), null); });
  await uji("formulir SUS dihitung di server dan wajib persetujuan", async () => {
    const tanpa = await periksaSurvei("sus", { nama: "A", kategori: "Calon pendiri startup", jawaban: Array(10).fill(3) }, false);
    assert.equal(tanpa.ok, false);
    const p = await periksaSurvei("sus", { nama: "A", kategori: "Calon pendiri startup", setuju: true, jawaban: Array(10).fill(3), skor_sus: 99 }, true);
    assert.ok(p.ok && p.data.skor_sus === 50);
  });
  await uji("rubrik wajib 10 indikator 1-4", async () => {
    const kurang = await periksaSurvei("praktisi_rubrik", { praktisi: "Dee Ferdinand", jabatan: "x", nilai: { D1a: { skor: 4 } } }, false);
    assert.equal(kurang.ok, false);
  });
  await uji("entitas belum dibuka saat berkas kosong", async () => {
    const p = await periksaSurvei("praktisi_entitas_kelas", { praktisi: "Dee Ferdinand", jabatan: "x" }, false);
    assert.ok(!p.ok && /belum dibuka/.test(p.galat));
  });
  await uji("pendiri: kirim akhir butuh kunci mulai, durasi dihitung server", async () => {
    const m = await periksaSurvei("pendiri_mulai", { nama: "B", setuju: true }, true);
    assert.ok(m.ok);
    const b = await simpanSurvei("pendiri_mulai", m.ok ? m.data : {}, true);
    const tanpa = await periksaSurvei("pendiri", { kunci: "salah", jawaban: Array(10).fill(4) }, true);
    assert.equal(tanpa.ok, false);
    const p = await periksaSurvei("pendiri", { kunci: b.id, jawaban: Array(10).fill(4), menit_manual: "90" }, true);
    assert.ok(p.ok && typeof p.data.durasi_detik === "number" && p.data.menit_manual === 90);
  });
  await uji("ekspor default tanpa baris uji", async () => {
    await simpanSurvei("sus", { nama: "nyata" }, false);
    const d = await daftarSurvei({});
    assert.ok(d.length >= 1 && d.every((b) => !b.uji));
    assert.ok((await daftarSurvei({ denganUji: true })).some((b) => b.uji));
  });
  console.log(`\n${n}/10 lulus`);
})().catch((e) => { console.error(e); process.exit(1); });

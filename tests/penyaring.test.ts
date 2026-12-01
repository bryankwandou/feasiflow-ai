// Uji penyaring kebocoran identitas (metodologi 4.5): tanpa jaringan dan tanpa Gemini.
import assert from "node:assert/strict";
import { Konteks } from "../lib/tiga-agen/alat";
import { bacaIde } from "../lib/tiga-agen/pemeriksa-isian";

const ide = { produk: "Pinjaman modal kerja UMKM", segmen: "UMKM", wilayah: "Jawa Timur", saluran: "aplikasi", pendapatan: "biaya layanan", deskripsi: "LPBBTI produktif" } as never;
let n = 0;
const uji = (nama: string, f: () => void | Promise<void>) => Promise.resolve(f()).then(() => { n++; console.log("lulus ", nama); });

(async () => {
  await uji("tanpa saring tidak ada yang dibuang", () => {
    const k = new Konteks(ide);
    const r = k.cek_direktori_ojk({ daftar_kata: ["danamas"] }) as { pencarian: { baris_cocok: number }[] };
    assert.ok(r.pencarian[0].baris_cocok >= 1);
    assert.equal(k.penyaringan.length, 0);
  });
  await uji("baris Direktori yang memuat istilah dibuang dan dicatat", () => {
    const k = new Konteks(ide);
    k.pasangSaring(["DANAMAS"]);
    k.agenAktif = "A1";
    const r = k.cek_direktori_ojk({ daftar_kata: ["danamas"] }) as { pencarian: { baris_cocok: number }[] };
    assert.equal(r.pencarian[0].baris_cocok, 0);
    assert.ok(k.penyaringan.length >= 1);
    assert.equal(k.penyaringan[0].istilah, "danamas");
    assert.equal(k.penyaringan[0].agen, "A1");
    assert.ok(!/danamas/i.test(k.semuaTeks()));
  });
  await uji("alamat laman yang memuat istilah tidak dibaca", async () => {
    const k = new Konteks(ide);
    k.pasangSaring(["danamas"]);
    k.agenAktif = "K2";
    const r = await k.bacaSatu("https://www.danamas.co.id/tentang");
    assert.ok("galat" in r && !JSON.stringify(r).toLowerCase().includes("danamas.co.id/x"));
    assert.equal(k.penyaringan[0].sumber, "baca_laman");
    assert.equal(k.gudang.size, 0);
  });
  await uji("saring tidak masuk ide yang dikirim ke model", () => {
    const i = bacaIde({ produk: "a", deskripsi: "b", saring: ["danamas"] } as never);
    assert.ok(!JSON.stringify(i).toLowerCase().includes("danamas"));
  });
  console.log(`\n${n}/4 lulus`);
})().catch((e) => { console.error(e); process.exit(1); });

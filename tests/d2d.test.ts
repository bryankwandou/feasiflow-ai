// Uji D2d (temuan uji D2d 1 Des 2026). Jalankan: npx tsx tests/d2d.test.ts
// Tanpa jaringan: agen pemeriksa di-mock, Gemini tidak dipanggil.
import assert from "node:assert/strict";
import { bacaAngka, bacaRezimModal, bacaSdm, hitungDinamis, skorD2d, type RezimModal } from "../lib/tiga-agen/dinamis";
import { periksaIsian, periksaKode, type PanggilAgen } from "../lib/tiga-agen/pemeriksa-isian";
import { RUBRIK, SYARAT_SDM, type Ide, type Indikator, type SkorIndikator } from "../lib/tiga-agen/tipe";

const DASAR: Ide = {
  produk: "Pinjaman modal kerja mingguan",
  segmen: "Perajin tenun ikat rumahan",
  wilayah: "Nusa Tenggara Timur",
  saluran: "Koperasi desa dan aplikasi",
  pendapatan: "Biaya layanan 3 persen per pencairan",
  biaya: "Gaji petugas lapangan, server, penagihan",
  deskripsi: "Platform pendanaan bersama untuk perajin tenun di Sumba, plafon Rp2 sampai 15 juta, tenor 8 minggu, dibayar dari hasil penjualan kain.",
  bentuk_hukum: "PT",
  pendapatan_bulanan: "80",
  biaya_bulanan: "55",
  biaya_awal: "400",
};
const SDM3 = SYARAT_SDM.join("; ");
const SDM2 = SYARAT_SDM.slice(0, 2).join("; ");
const SDM1 = SYARAT_SDM[0];
const SDM3_LAMA = "Direksi sekurang-kurangnya 2 orang berpengalaman; Tenaga ahli TI berpengalaman sekurang-kurangnya 3 tahun; Fungsi audit internal";
const AGEN_BERSIH: PanggilAgen = (async () => ({ isi: { role: "model", parts: [] }, teks: JSON.stringify({ lpbbti: true, masalah: [], pertanyaan: [], terbatas: [] }), panggilanAlat: [] })) as PanggilAgen;

const kasus: [string, () => void | Promise<void>][] = [];
const uji = (n: string, f: () => void | Promise<void>) => kasus.push([n, f]);
const d2d = (modal: string, sdm: string, rezim?: RezimModal) => skorD2d({ ...DASAR, modal_disetor: modal, rencana_sdm: sdm }, rezim);

// ── S1-S6 laporan (skor dan bukti) ──
for (const [n, modal, sdm, harap] of [
  ["S1", "25", SDM3, 100], ["S2", "10", SDM3, 50], ["S3", "25", SDM2, 50],
  ["S4", "5", SDM1, 0], ["S5", "", SDM3, 50], ["S6", "Rp25 miliar", SDM3, 100],
] as const) {
  uji(`${n}: modal "${modal}" -> D2d ${harap}`, () => {
    const r = d2d(modal, sdm);
    assert.equal(r.skor, harap, r.bukti);
    if (modal) assert.match(r.bukti, /syarat Rp25 miliar \(POJK Nomor 40 Tahun 2024 Pasal 7\)/);
    else assert.match(r.bukti, /modal disetor kosong.*bukti terbatas/);
  });
}
uji("label centang lama tetap terbaca 3 syarat", () => assert.equal(d2d("25", SDM3_LAMA).skor, 100));
uji("label centang direksi berbunyi 'Direksi paling sedikit 2 orang'", () => assert.equal(SYARAT_SDM[0], "Direksi paling sedikit 2 orang"));

// ── Temuan 2: rupiah penuh tanpa satuan ──
for (const [masuk, harap] of [
  ["Rp 2.500.000.000", 2.5], ["2500000000", 2.5], ["Rp2,5 M", 2.5], ["2,5 miliar", 2.5], ["25 miliar", 25], ["25", 25],
  ["Rp 25.000.000.000", 25], ["25.000 juta", 25], ["2,5 milyar", 2.5], ["Rp25.000.000.000,-", 25], ["25,0", 25], ["", null],
] as const) {
  uji(`bacaAngka "${masuk}" = ${harap} miliar`, () => assert.equal(bacaAngka(masuk, "miliar"), harap));
}
uji("bacaAngka juta: 80000000 rupiah = 80 juta; 80 = 80 juta", () => {
  assert.equal(bacaAngka("80000000", "juta"), 80);
  assert.equal(bacaAngka("80", "juta"), 80);
});
uji("Rp 2.500.000.000 -> D2d 50 dan bukti tanpa 'Rp2.500.000.000 miliar'", () => {
  const r = d2d("Rp 2.500.000.000", SDM3);
  assert.equal(r.skor, 50);
  assert.ok(!/2\.500\.000\.000 miliar/.test(r.bukti), r.bukti);
  assert.match(r.bukti, /Rp2,5 miliar di bawah syarat Rp25 miliar/);
});
uji("Rp 25.000.000.000 -> D2d 100, bukti Rp25 miliar", () => {
  const r = d2d("Rp 25.000.000.000", SDM3);
  assert.equal(r.skor, 100);
  assert.match(r.bukti, /^Modal disetor Rp25 miliar memenuhi/);
});
uji("pemeriksa kode: Rp 2.500.000.000 tidak lagi diberi peringatan 'tidak wajar'", () => {
  const h = periksaKode({ ...DASAR, modal_disetor: "Rp 2.500.000.000" });
  assert.ok(!h.masalah.some((m) => m.isian === "modal_disetor"), JSON.stringify(h.masalah));
});

// ── Temuan 3: kalimat negatif ──
const sdm = (t: string) => bacaSdm({ ...DASAR, rencana_sdm: t })!;
uji("daftar dinegasikan sekaligus -> tidak ada syarat; modal 25 -> D2d 50", () => {
  assert.deepEqual({ ...sdm("belum ada direksi, tenaga ahli TI, dan audit internal") }, { direksi: false, ahliTI: false, audit: false });
  assert.equal(d2d("25", "belum ada direksi, tenaga ahli TI, dan audit internal").skor, 50);
  assert.equal(d2d("10", "belum ada direksi, tenaga ahli TI, dan audit internal").skor, 0);
});
for (const t of ["belum ada audit internal", "tidak ada audit internal", "tanpa audit internal", "belum memiliki audit internal", "akan merekrut auditor internal", "audit internal belum ada"]) {
  uji(`negatif audit: "${t}"`, () => assert.equal(sdm(t).audit, false));
}
for (const t of ["belum ada direksi", "direksi belum ada", "tidak ada direktur", "akan merekrut direksi"]) {
  uji(`negatif direksi: "${t}"`, () => assert.equal(sdm(t).direksi, false));
}
for (const t of ["belum memiliki tenaga ahli TI", "akan merekrut tenaga ahli TI", "tanpa ahli teknologi informasi"]) {
  uji(`negatif TI: "${t}"`, () => assert.equal(sdm(t).ahliTI, false));
}
uji("campuran: direksi 3 orang dan tenaga ahli TI ada, tetapi belum ada audit internal", () => {
  assert.deepEqual({ ...sdm("Direksi 3 orang dan tenaga ahli TI sudah ada, tetapi belum ada audit internal"), jumlahDireksi: undefined }, { direksi: true, ahliTI: true, audit: false, jumlahDireksi: undefined });
});
uji("campuran koma: direksi 2 orang, tenaga ahli TI, belum ada audit internal", () => {
  const s = sdm("direksi 2 orang, tenaga ahli TI, belum ada audit internal");
  assert.equal(s.direksi, true); assert.equal(s.ahliTI, true); assert.equal(s.audit, false);
});
uji("teks bebas positif lengkap -> D2d 100", () => {
  assert.equal(d2d("25", "Dua direktur berpengalaman, tenaga ahli TI 5 tahun, dan unit audit internal").skor, 100);
});

// ── Temuan 4: jumlah direksi ──
uji("tidak punya audit internal; direksi 1 orang -> direksi dan audit tidak memenuhi", () => {
  const s = sdm("tidak punya audit internal; direksi 1 orang");
  assert.equal(s.direksi, false); assert.equal(s.audit, false); assert.equal(s.jumlahDireksi, 1);
  const r = d2d("25", "tidak punya audit internal; direksi 1 orang");
  assert.equal(r.skor, 50);
  assert.match(r.bukti, /direksi paling sedikit 2 orang \(tertulis 1 orang\)/);
});
uji("direksi 1 orang + TI + audit, modal 25 -> 50", () => assert.equal(d2d("25", "Direksi 1 orang; tenaga ahli TI; audit internal").skor, 50));
uji("seorang direktur -> tidak memenuhi", () => assert.equal(sdm("seorang direktur").direksi, false));
uji("direksi 2 orang + TI + audit, modal 25 -> 100", () => assert.equal(d2d("25", "Direksi 2 orang; tenaga ahli TI; audit internal").skor, 100));
uji("direksi tanpa jumlah tetap dianggap disebut", () => assert.equal(sdm("direksi, tenaga ahli TI, audit internal").direksi, true));

// ── Temuan 1: rezim modal saat pendaftaran ──
uji("modal 3 miliar rezim 2016 -> modal terpenuhi (D2d 100 dengan SDM lengkap)", () => {
  const r = d2d("3", SDM3, "pojk77_2016");
  assert.equal(r.skor, 100, r.bukti);
  assert.match(r.bukti, /memenuhi syarat Rp2,5 miliar \(POJK Nomor 77\/POJK\.01\/2016\)/);
});
uji("modal 3 miliar rezim 2022 -> modal tidak terpenuhi (D2d 50)", () => {
  const r = d2d("3", SDM3, "pojk10_2022");
  assert.equal(r.skor, 50, r.bukti);
  assert.match(r.bukti, /di bawah syarat Rp25 miliar \(POJK Nomor 10\/POJK\.05\/2022\)/);
});
uji("modal 3 miliar tanpa rezim -> ambang 25 (D2d 50)", () => assert.equal(d2d("3", SDM3).skor, 50));
uji("modal 3 miliar rezim 2016, SDM 1 syarat -> 50; modal 2 miliar SDM 1 -> 0", () => {
  assert.equal(d2d("3", SDM1, "pojk77_2016").skor, 50);
  assert.equal(d2d("2", SDM1, "pojk77_2016").skor, 0);
});
uji("bacaRezimModal: nama, tanggal, dan nilai tidak sah", () => {
  assert.equal(bacaRezimModal({ rezim_modal: "pojk77_2016" }), "pojk77_2016");
  assert.equal(bacaRezimModal({ rezim_modal: "POJK10_2022" }), "pojk10_2022");
  assert.equal(bacaRezimModal({ tanggal_daftar: "2019-03-11" }), "pojk77_2016");
  assert.equal(bacaRezimModal({ tanggal_daftar: "2022-07-03" }), "pojk77_2016");
  assert.equal(bacaRezimModal({ tanggal_daftar: "2022-07-04" }), "pojk10_2022");
  assert.equal(bacaRezimModal({ tanggal_daftar: "2023-01-01" }), "pojk10_2022");
  assert.equal(bacaRezimModal({ rezim_modal: "ngawur" }), undefined);
  assert.equal(bacaRezimModal({}), undefined);
  assert.equal(bacaRezimModal(undefined), undefined);
});
uji("skor tampilan D2d memakai ambang rezim: modal 3 rezim 2016 + 3 syarat = 100", () => {
  const skor = Object.fromEntries(RUBRIK.map((i) => [i, { skor: 50, bukti: "", sumber: "" }])) as Record<Indikator, SkorIndikator>;
  skor.D2d = d2d("3", SDM2, "pojk77_2016");
  const x = hitungDinamis({ ide: { ...DASAR, modal_disetor: "3", rencana_sdm: SDM2 }, skor, rezimModal: "pojk77_2016" });
  assert.equal(x.indikator.D2d, 57.5);
  const y = hitungDinamis({ ide: { ...DASAR, modal_disetor: "3", rencana_sdm: SDM2 }, skor });
  assert.ok(y.indikator.D2d < 57.5);
});

// ── Temuan 5: ditandaiTerbatas ──
uji("modal kosong (S5) masuk ditandaiTerbatas", async () => {
  const g = await periksaIsian({ ...DASAR, modal_disetor: "", rencana_sdm: SDM3 }, 1, { panggil: AGEN_BERSIH });
  assert.equal(g.status, "lanjut");
  assert.ok(g.catatan!.ditandaiTerbatas.includes("modal_disetor"), JSON.stringify(g.catatan));
  assert.ok(!g.catatan!.ditandaiTerbatas.includes("rencana_sdm"));
});
uji("modal tak terbaca (dua puluh lima miliar), putaran 3 -> dikosongkan dan ditandai terbatas", async () => {
  const g = await periksaIsian({ ...DASAR, modal_disetor: "dua puluh lima miliar", rencana_sdm: SDM3 }, 3, { panggil: AGEN_BERSIH });
  assert.equal(g.status, "lanjut");
  assert.equal(g.ide.modal_disetor, undefined);
  assert.ok(g.catatan!.ditandaiTerbatas.includes("modal_disetor"));
  assert.equal(skorD2d(g.ide).skor, 50);
});
uji("SDM kosong masuk ditandaiTerbatas; isian lengkap tidak ditandai", async () => {
  const g = await periksaIsian({ ...DASAR, modal_disetor: "25", rencana_sdm: "" }, 1, { panggil: AGEN_BERSIH });
  assert.ok(g.catatan!.ditandaiTerbatas.includes("rencana_sdm"));
  const h = await periksaIsian({ ...DASAR, modal_disetor: "25", rencana_sdm: SDM3 }, 1, { panggil: AGEN_BERSIH });
  assert.deepEqual(h.catatan!.ditandaiTerbatas, []);
});

(async () => {
  let lulus = 0, gagal = 0;
  for (const [n, f] of kasus) {
    try { await f(); lulus++; console.log("lulus  " + n); }
    catch (e) { gagal++; console.log("GAGAL  " + n + "\n       " + String((e as Error).message).split("\n")[0]); }
  }
  console.log(`\n${lulus} lulus, ${gagal} gagal dari ${kasus.length}`);
  process.exit(gagal ? 1 : 0);
})();

// Uji regresi pembacaan dokumen dan pemeriksaan kode (3 Des 2026), tanpa jaringan dan tanpa Gemini.
// Tiap kasus berasal dari cacat nyata pada laporan analisis pitch deck slide HTML:
//  1. pengekstrak lama hanya mengambil <p>/<li>/<td>/<h1-4> lebih dari 25 karakter: 180 dari 770 kata terbaca;
//  2. tahap "Prototipe" terisi padahal dokumen menulis "tahap pilot" (isian pilihan tidak diperiksa kutipannya);
//  3. nilai isian tidak harus berasal dari dokumen (cukup kutipannya yang ada);
//  4. A1 menulis "CROWDE tercatat dalam direktori" padahal Direktori Maret 2026 hanya memuat Crowdo;
//  5. rencana aksi mengutip berkas statistik untuk klaim yang tidak ada di berkas itu;
//  6. agen menghabiskan giliran membaca YouTube dan aplikasi data.ojk.go.id yang pasti gagal.
import assert from "node:assert/strict";
import { teksDokumen } from "../lib/agents-ts/search";
import { kutipanAda, nilaiBerdasar, petakanKeIde, type Panggil } from "../lib/tiga-agen/ambil-dokumen";
import { alasanTakBermakna } from "../lib/tiga-agen/pemeriksa-isian";
import { namaTanpaDirektori } from "../lib/tiga-agen/pipeline";
import { kataDidukung } from "../lib/tiga-agen/rekomendasi";
import { takTerbaca } from "../lib/tiga-agen/alat";

let n = 0;
const kasus: [string, () => void | Promise<void>][] = [];
const uji = (nama: string, f: () => void | Promise<void>) => kasus.push([nama, f]);

const DEK = `<html><head><title>x</title><style>.a{}</style></head><body><svg><symbol id="i"/></svg>
<div class="deck">
<section><h1>AgriPinjam lends to farmers</h1><p class="lede">Pinjaman panen · tahap pilot</p>
<aside class="notes">Petani dapat pinjaman modal tanam lewat koperasi.</aside></section>
<section><div class="lapis"><div><b>1. Asuransi</b><span>Wajib per pinjaman</span></div>
<div><b>3. Cadangan</b><span>20% dana pool, rencana</span></div></div>
<div class="kredit">Sawah · Foto: Someone, CC BY-SA 3.0, Wikimedia Commons</div></section>
<section><table><tr><th>Mitra</th><th>Peran</th></tr><tr><td>Koperasi</td><td>Penyalur</td></tr></table>
<div><span>+ 15% dari premi</span> biaya administrasi polis</div><nav><button>&larr; &rarr;</button></nav></section>
</div></body></html>`;

uji("teksDokumen: teks pendek di div/span, catatan pembicara, tabel, dan penanda slide terbaca", () => {
  const t = teksDokumen(DEK);
  for (const s of ["[Slide 1]", "[Slide 3]", "Catatan pembicara: Petani dapat pinjaman modal tanam lewat koperasi.", "1. Asuransi",
    "20% dana pool, rencana", "Koperasi | Penyalur", "+ 15% dari premi", "tahap pilot"]) assert.ok(t.includes(s), "hilang: " + s);
  assert.ok(!/Wikimedia|symbol|\.a\{\}/.test(t), "kredit foto, svg, atau css ikut terbaca");
});

const mock = (isian: unknown): Panggil => (async () => ({ teks: JSON.stringify({ isian }), panggilanAlat: [], isi: { role: "model", parts: [] } })) as unknown as Panggil;
const SUMBER = teksDokumen(DEK);

uji("pemetaan: tahap Prototipe ditolak bila dokumen hanya menulis tahap pilot", async () => {
  const r = await petakanKeIde(SUMBER, { panggil: mock({ tahap: { nilai: "Prototipe", kutipan: "Pinjaman panen tahap pilot" } }) });
  assert.equal(r.ide.tahap, undefined);
  assert.ok(r.ditolak.some((x) => x.isian === "tahap"));
});
uji("pemetaan: jenis Produktif diterima bila kutipan menyebut modal tanam", async () => {
  const r = await petakanKeIde(SUMBER, { panggil: mock({ jenis: { nilai: "Produktif", kutipan: "Petani dapat pinjaman modal tanam lewat koperasi" } }) });
  assert.equal(r.ide.jenis, "Produktif");
});
uji("pemetaan: saluran 'Online' ditolak karena kata itu tidak ada di dokumen, 'lewat koperasi' diterima", async () => {
  const a = await petakanKeIde(SUMBER, { panggil: mock({ saluran: { nilai: "Online", kutipan: "pinjaman modal tanam lewat koperasi" } }) });
  assert.equal(a.ide.saluran, undefined);
  const b = await petakanKeIde(SUMBER, { panggil: mock({ saluran: { nilai: "Lewat koperasi", kutipan: "pinjaman modal tanam lewat koperasi" } }) });
  assert.equal(b.ide.saluran, "Lewat koperasi");
});
uji("pemetaan: rencana_data berisi data cuaca/transaksi ditolak (bukan perlindungan data pribadi)", async () => {
  const dok = SUMBER + "\nData BMKG Oracle membaca curah hujan\nData pribadi petani dienkripsi dan hanya dibuka dengan persetujuan anggota";
  const a = await petakanKeIde(dok, { panggil: mock({ rencana_data: { nilai: "Data BMKG Oracle membaca curah hujan", kutipan: "Data BMKG Oracle membaca curah hujan" } }) });
  assert.equal(a.ide.rencana_data, undefined);
  const b = await petakanKeIde(dok, { panggil: mock({ rencana_data: { nilai: "Data pribadi petani dienkripsi; dibuka dengan persetujuan anggota", kutipan: "Data pribadi petani dienkripsi dan hanya dibuka" } }) });
  assert.ok(b.ide.rencana_data);
});
uji("alasanTakBermakna: singkatan BMKG/UMKM/LPBBTI tidak menggugurkan deskripsi, ketikan KJHKJH tetap ditolak", () => {
  assert.equal(alasanTakBermakna("deskripsi", "Pinjaman modal tanam bagi petani dengan klaim otomatis dari data curah hujan BMKG untuk UMKM sesuai LPBBTI"), "");
  assert.notEqual(alasanTakBermakna("produk", "Pinjaman KJHKJH"), "");
});
uji("kutipanAda: sisipan satu kata sambung masih sah, kutipan karangan tetap ditolak", () => {
  const s2 = "petani membayar enam persen pemodal menerima lima persen platform satu persen dari bunga tahunan";
  assert.ok(kutipanAda("petani membayar enam persen pemodal menerima lima persen dan platform satu persen", s2));
  assert.ok(!kutipanAda("investor menerima bagi hasil sepuluh persen setiap bulan dari platform", s2));
});
uji("nilaiBerdasar: ambang 70 persen kata bermakna", () => {
  const s = "asuransi wajib per pinjaman cadangan 20 dana pool rencana";
  assert.ok(nilaiBerdasar("Asuransi wajib per pinjaman; cadangan 20% dana pool (rencana)", s));
  assert.ok(!nilaiBerdasar("Penjaminan Askrindo dan reasuransi syariah", s));
});

const DIR = "PT Mediator Komunitas Indonesia | Crowdo | KEP-133/D.05/2019\nPT Pasar Dana Pinjaman | Danamas | KEP-49/D.05/2017";
uji("namaTanpaDirektori: CROWDE dibuang, Crowdo dan Danamas lolos, kalimat tanpa klaim tidak diperiksa", () => {
  assert.deepEqual(namaTanpaDirektori("FAKTA: Penyelenggara sektor agrikultur CROWDE tercatat dalam direktori resmi OJK.", DIR), ["CROWDE"]);
  assert.deepEqual(namaTanpaDirektori("FAKTA: Crowdo tercatat dalam Direktori LPBBTI berizin OJK.", DIR), []);
  assert.deepEqual(namaTanpaDirektori("FAKTA: DANAMAS terdaftar di OJK sejak 2017.", DIR), []);
  assert.deepEqual(namaTanpaDirektori("PENILAIAN: Persaingan ketat dengan AGRIKU di wilayah ini.", DIR), []);
  assert.deepEqual(namaTanpaDirektori("FAKTA: Jumlah penyelenggara LPBBTI berizin di OJK sebanyak 95.", DIR), []);
});

uji("kataDidukung: klaim berlapis dengan sitasi berkas statistik ditolak, klaim dari sumber diterima", () => {
  const stat = "Statistik LPBBTI OJK untuk Jawa Tengah: penyaluran pinjaman tahun 2023 sebesar Rp18.800,4 miliar, outstanding pinjaman";
  assert.ok(!kataDidukung("Risiko gagal bayar pinjaman pertanian dapat ditangani dengan skema penahanan risiko berlapis agar pemodal terlindungi.", stat));
  assert.ok(kataDidukung("Statistik LPBBTI OJK mencatat penyaluran pinjaman Jawa Tengah tahun 2023 sebesar Rp18.800,4 miliar.", stat));
});

uji("takTerbaca: video, media sosial, dan aplikasi data OJK ditolak sebelum diambil", () => {
  for (const a of ["https://www.youtube.com/watch?v=1", "https://youtu.be/x", "https://data.ojk.go.id/SJKPublic", "https://www.instagram.com/p/1"]) assert.ok(takTerbaca(a), a);
  for (const a of ["https://ojk.go.id/id/berita", "https://www.bps.go.id/id", "https://keuangan.kontan.co.id/news/x"]) assert.ok(!takTerbaca(a), a);
});

(async () => {
  for (const [nama, f] of kasus) {
    try { await f(); n++; console.log("lulus ", nama); } catch (e) { console.log("GAGAL ", nama, "\n ", String(e).slice(0, 300)); }
  }
  console.log(`${n}/${kasus.length} lulus`);
  if (n !== kasus.length) process.exit(1);
})();

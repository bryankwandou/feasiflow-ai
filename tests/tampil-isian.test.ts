// Uji lapisan tampilan judul laporan dan label isian. Jalankan: npx tsx tests/tampil-isian.test.ts
import assert from "node:assert/strict";
import { labelIsian, rapikanNamaIsian, redupJudul } from "../lib/tampil-isian";

// Segmen sudah ada di teks produk (beda huruf besar-kecil): tidak ditambahkan lagi.
assert.equal(redupJudul("Pinjaman dan asuransi panen untuk petani koperasi", "Petani Koperasi"), "");
assert.equal(redupJudul("Pinjaman for petani koperasi", "petani koperasi"), "");
// Segmen belum ada: ditambahkan sekali, kata pengguna utuh.
assert.equal(redupJudul("Pinjaman modal kerja", "Petani gurem"), "untuk Petani gurem");
assert.equal(redupJudul("Pinjaman modal kerja", ""), "untuk segmen sasaran");

assert.equal(labelIsian("modal_disetor"), "modal disetor");
assert.equal(labelIsian("rencana_sdm"), "rencana SDM");
assert.equal(labelIsian("struktur_biaya", "en"), "cost structure");
assert.equal(labelIsian("isian_baru"), "isian baru");
assert.equal(
  rapikanNamaIsian("modal_disetor kosong; pendapatan_bulanan dan hubungan_pelanggan belum jelas"),
  "modal disetor kosong; proyeksi pendapatan per bulan dan hubungan pelanggan belum jelas",
);
console.log("tampil-isian: semua uji lulus");

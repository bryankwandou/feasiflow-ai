"use client";

// Komponen bersama formulir survei: kerangka halaman, pilihan skala, blok SUS, dan pengirim.
import { useState } from "react";
import { SUS_BUTIR, SUS_SKALA } from "@/lib/survei";

export const isian =
  "w-full rounded-lg border border-line bg-white px-3 py-2.5 text-[15px] text-fg outline-none transition-colors focus:border-fg";
export const tombol =
  "rounded-full bg-accent px-5 py-2.5 text-sm font-medium text-white transition-colors duration-150 hover:bg-black focus-ring disabled:opacity-50";
export const tombolKedua =
  "rounded-full border border-line bg-white px-5 py-2.5 text-sm text-fg transition-colors hover:border-fg focus-ring disabled:opacity-50";

export function Kerangka({ judul, pengantar, children }: { judul: string; pengantar?: React.ReactNode; children: React.ReactNode }) {
  return (
    <main className="min-h-screen px-4 py-8">
      <div className="mx-auto max-w-3xl">
        <a href="/survei" className="text-sm text-muted hover:text-fg transition-colors">Formulir penelitian</a>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">{judul}</h1>
        {pengantar && <div className="mt-3 text-[15px] leading-relaxed text-muted">{pengantar}</div>}
        <div className="mt-6 space-y-5">{children}</div>
      </div>
    </main>
  );
}

export function Kartu({ judul, children }: { judul?: string; children: React.ReactNode }) {
  return (
    <section className="glass-card rounded-2xl p-5 sm:p-6">
      {judul && <h2 className="mb-4 text-lg font-semibold tracking-tight">{judul}</h2>}
      {children}
    </section>
  );
}

export function Label({ htmlFor, children }: { htmlFor?: string; children: React.ReactNode }) {
  return <label htmlFor={htmlFor} className="mb-1.5 block text-sm text-muted">{children}</label>;
}

/** Pilihan satu angka 1..n dengan label tiap angka. */
export function Skala({ nama, nilai, ubah, label, legenda }: { nama: string; nilai: number | undefined; ubah: (n: number) => void; label: readonly string[]; legenda: string }) {
  return (
    <fieldset>
      <legend className="sr-only">{legenda}</legend>
      <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${label.length}, minmax(0, 1fr))` }}>
        {label.map((t, i) => {
          const n = i + 1;
          const aktif = nilai === n;
          return (
            <label key={n} className={`flex cursor-pointer flex-col items-center gap-1 rounded-lg border px-1 py-2 text-center transition-colors focus-within:border-fg ${aktif ? "border-fg bg-fg text-white" : "border-line bg-white text-fg hover:border-fg"}`}>
              <input type="radio" name={nama} value={n} checked={aktif} onChange={() => ubah(n)} className="sr-only" />
              <span className="text-base font-semibold tnum">{n}</span>
              <span className={`text-[11px] leading-tight ${aktif ? "text-white" : "text-muted"}`}>{t}</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

export function BlokSus({ jawaban, ubah }: { jawaban: (number | undefined)[]; ubah: (i: number, n: number) => void }) {
  return (
    <ol className="space-y-5">
      {SUS_BUTIR.map((b, i) => (
        <li key={i}>
          <p className="mb-2 text-[15px] text-fg"><span className="tnum text-faint">{i + 1}.</span> {b}</p>
          <Skala nama={`sus${i}`} nilai={jawaban[i]} ubah={(n) => ubah(i, n)} label={SUS_SKALA} legenda={`Pernyataan ${i + 1}`} />
        </li>
      ))}
    </ol>
  );
}

/** Baris uji ditandai lewat ?uji=1 di alamat halaman, supaya tidak ikut ekspor default. */
export function modeUji(): boolean {
  if (typeof window === "undefined") return false;
  return new URLSearchParams(window.location.search).get("uji") === "1";
}

export async function kirimSurvei(jenis: string, data: Record<string, unknown>): Promise<{ ok: true; id: string; skor_sus?: number } | { ok: false; galat: string }> {
  try {
    const r = await fetch("/api/survei", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ jenis, data, uji: modeUji() }) });
    const j = await r.json();
    if (!r.ok) return { ok: false, galat: j.error || "Gagal menyimpan." };
    return { ok: true, id: j.id, skor_sus: j.skor_sus };
  } catch {
    return { ok: false, galat: "Sambungan gagal. Coba lagi." };
  }
}

export function useKirim() {
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState("");
  return { sibuk, setSibuk, galat, setGalat };
}

export function Galat({ pesan }: { pesan: string }) {
  return pesan ? <p role="alert" className="text-sm text-rose-700">{pesan}</p> : null;
}

export function Terima({ judul, children }: { judul: string; children?: React.ReactNode }) {
  return (
    <Kartu>
      <h2 className="text-lg font-semibold tracking-tight">{judul}</h2>
      <div className="mt-2 text-[15px] leading-relaxed text-muted">{children}</div>
    </Kartu>
  );
}

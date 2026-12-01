"use client";

import { PRAKTISI } from "@/lib/survei";
import { Kartu, Label, isian } from "./Bagian";

export interface IdentitasPraktisi { praktisi: string; nama_lain: string; jabatan: string }

export function IsianPraktisi({ nilai, ubah }: { nilai: IdentitasPraktisi; ubah: (v: IdentitasPraktisi) => void }) {
  return (
    <Kartu judul="Identitas praktisi">
      <fieldset>
        <legend className="mb-1.5 text-sm text-muted">Nama</legend>
        <div className="space-y-2">
          {[...PRAKTISI, "Lainnya"].map((x) => (
            <label key={x} className="flex items-center gap-2 text-[15px] text-fg">
              <input type="radio" name="praktisi" required checked={nilai.praktisi === x} onChange={() => ubah({ ...nilai, praktisi: x })} /> {x}
            </label>
          ))}
        </div>
        {nilai.praktisi === "Lainnya" && (
          <input aria-label="Nama lengkap" placeholder="Nama lengkap" required value={nilai.nama_lain} onChange={(e) => ubah({ ...nilai, nama_lain: e.target.value })} className={`mt-2 ${isian}`} />
        )}
      </fieldset>
      <div className="mt-4">
        <Label htmlFor="jabatan">Jabatan dan instansi saat ini</Label>
        <input id="jabatan" required value={nilai.jabatan} onChange={(e) => ubah({ ...nilai, jabatan: e.target.value })} className={isian} />
      </div>
    </Kartu>
  );
}

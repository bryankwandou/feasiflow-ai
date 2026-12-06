// Pengukuran waktu CPU untuk memantau kuota Active CPU Vercel (Fluid compute).
// node_ms: CPU proses Node (resolusi mikrodetik). Chromium berjalan sebagai proses
// terpisah sehingga tidak ikut di sini; karena itu vm_ms membaca /proc/stat, yaitu
// CPU seluruh mesin fungsi (resolusi 10 ms), termasuk Chromium. Di komputer
// tanpa /proc (Windows) vm_ms bernilai null.

import { readFileSync } from "node:fs";

export type TitikCpu = { node_us: number; vm_jiffy: number | null };

function jiffyMesin(): number | null {
  try {
    const baris = readFileSync("/proc/stat", "utf8").split("\n", 1)[0];
    // cpu user nice system idle iowait irq softirq steal ...: yang dihitung hanya waktu sibuk.
    const [, user, nice, system, , , irq, softirq] = baris.trim().split(/\s+/).map(Number);
    return user + nice + system + (irq || 0) + (softirq || 0);
  } catch {
    return null;
  }
}

export function titikCpu(): TitikCpu {
  const u = process.cpuUsage();
  return { node_us: u.user + u.system, vm_jiffy: jiffyMesin() };
}

/** Selisih CPU sejak titik awal, dalam milidetik. */
export function selisihCpu(awal: TitikCpu): { node_ms: number; vm_ms: number | null } {
  const kini = titikCpu();
  return {
    node_ms: Math.round((kini.node_us - awal.node_us) / 10) / 100,
    vm_ms: kini.vm_jiffy !== null && awal.vm_jiffy !== null ? (kini.vm_jiffy - awal.vm_jiffy) * 10 : null,
  };
}

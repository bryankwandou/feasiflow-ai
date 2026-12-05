// Koreksi salah ketik singkatan oleh model. Uji produksi dek NusaHarvest (3 Des 2026): A2 dan A3 menulis "BMGK"
// padahal ide dan dokumen menulis "BMKG". Singkatan huruf besar di keluaran model yang tidak ada di teks rujukan
// diganti dengan singkatan rujukan yang hurufnya sama persis (anagram), misalnya BMGK -> BMKG, OKJ -> OJK.
// Singkatan yang tidak punya padanan anagram dibiarkan (bisa singkatan sah dari pengetahuan umum).

const SINGKATAN = /\b[A-Z]{3,6}\b/g;
const urut = (s: string) => s.split("").sort().join("");

export function betulkanSingkatan(teks: string, rujukan: string): string {
  const ada = new Set(rujukan.match(SINGKATAN) || []);
  const perAnagram = new Map<string, string[]>();
  for (const a of ada) perAnagram.set(urut(a), [...(perAnagram.get(urut(a)) || []), a]);
  return teks.replace(SINGKATAN, (s) => {
    if (ada.has(s)) return s;
    const calon = perAnagram.get(urut(s));
    // Hanya bila padanannya tunggal, agar tidak menebak di antara dua singkatan sah.
    return calon && calon.length === 1 ? calon[0] : s;
  });
}

/** Kunci berisi alamat atau URL tidak disentuh (URL OJK memuat huruf besar). */
const LEWATI = new Set(["sumber", "url", "alamat"]);
/** Terapkan pada semua string di dalam objek (BMC, risiko, kritik, bukti skor), mengembalikan salinan. */
export function betulkanObjek<T>(obj: T, rujukan: string): T {
  if (typeof obj === "string") return betulkanSingkatan(obj, rujukan) as unknown as T;
  if (Array.isArray(obj)) return obj.map((x) => betulkanObjek(x, rujukan)) as unknown as T;
  if (obj && typeof obj === "object") {
    return Object.fromEntries(Object.entries(obj as Record<string, unknown>).map(([k, v]) => [k, LEWATI.has(k) ? v : betulkanObjek(v, rujukan)])) as T;
  }
  return obj;
}

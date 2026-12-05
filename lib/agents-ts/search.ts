// Pembantu pengambilan laman: tingkat sumber dan ekstraksi teks utama.

export interface SearchResult {
  title: string;
  url: string;
  snippet: string;
  /** Teks halaman penuh hasil pengambilan; kosong bila pengambilan gagal. */
  content?: string;
  /** Jumlah kata teks yang berhasil diekstraksi — dipakai untuk provenans. */
  words?: number;
  /** Tingkat sumber: 1 resmi, 2 media/asosiasi, 3 sinyal publik. */
  tier?: 1 | 2 | 3;
}

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Chrome/131.0 Safari/537.36";

const HEADERS: Record<string, string> = {
  "User-Agent": UA,
  "Accept-Language": "id-ID,id;q=0.9,en;q=0.8",
  Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
};

/** Domain resmi → Tier 1. Statistik dan regulasi hanya sah dari sini. */
const TIER1 = [
  "ojk.go.id",
  "bps.go.id",
  "bi.go.id",
  "kemenkeu.go.id",
  "peraturan.go.id",
  "jdih.go.id",
];
/** Media ekonomi dan asosiasi industri → Tier 2. */
const TIER2 = [
  "kontan.co.id",
  "bisnis.com",
  "katadata.co.id",
  "cnbcindonesia.com",
  "kompas.com",
  "tempo.co",
  "fintech.id",
  "techinasia.com",
  "dailysocial.id",
  "afpi.or.id",
  "antaranews.com",
  "rri.co.id",
  "detik.com",
  "cnnindonesia.com",
  "republika.co.id",
  "infobanknews.com",
];

/** Nama host alamat (huruf kecil); kosong bila alamat tidak sah. */
export function hostDari(url: string): string {
  try { return new URL(url).hostname.toLowerCase().replace(/\.$/, ""); } catch { return ""; }
}
/** Cocok bila host sama persis dengan domain atau subdomainnya, bukan sekadar memuat teksnya. */
export const cocokDomain = (url: string, d: string) => {
  const h = hostDari(url);
  return !!h && (h === d || h.endsWith("." + d));
};

export function tierOf(url: string): 1 | 2 | 3 {
  // Seluruh domain .go.id (kementerian, pemerintah daerah, BPS daerah) adalah situs resmi pemerintah: pendaftarannya
  // khusus instansi pemerintah. Dulu hanya 6 domain, sehingga bdsp2.pertanian.go.id dan jatengprov.go.id tergolong
  // tingkat 4 padahal prompt A1 menyuruh memakai data kementerian dan pemerintah daerah (uji produksi 3 Des 2026).
  if (TIER1.some((d) => cocokDomain(url, d)) || hostDari(url).endsWith(".go.id")) return 1;
  if (TIER2.some((d) => cocokDomain(url, d))) return 2;
  return 3;
}

function decodeEntities(s: string): string {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&middot;/g, "·")
    .replace(/&rarr;/g, "→")
    .replace(/&ndash;|&mdash;/g, "-")
    .replace(/&#(\d{1,6});/g, (_, d: string) => { const n = Number(d); return n > 0 && n < 0x110000 ? String.fromCodePoint(n) : " "; })
    .replace(/&#x([0-9a-f]{1,6});/gi, (_, x: string) => { const n = parseInt(x, 16); return n > 0 && n < 0x110000 ? String.fromCodePoint(n) : " "; });
}

function stripTags(html: string): string {
  return decodeEntities(html.replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim();
}


/**
 * Ekstraksi teks utama tanpa pustaka eksternal, agar berjalan pada runtime
 * serverless. Membuang script, style, nav, header, footer, dan aside, lalu
 * memilih blok teks terpanjang.
 */
function extractMain(html: string): string {
  let h = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<nav[\s\S]*?<\/nav>/gi, " ")
    .replace(/<header[\s\S]*?<\/header>/gi, " ")
    .replace(/<footer[\s\S]*?<\/footer>/gi, " ")
    .replace(/<aside[\s\S]*?<\/aside>/gi, " ")
    // Hanya tag <form> yang dibuang, isinya tidak. Laman ASP.NET/SharePoint (seluruh ojk.go.id/*.aspx) membungkus
    // SELURUH badan halaman dalam satu <form id="aspnetForm">; membuang form beserta isinya menyisakan 6-8 kata judul,
    // sehingga 49 dari 76 kegagalan baca_laman di log produksi (Nov-Des 2026) adalah laman OJK yang sebenarnya terbuka.
    // Kotak isian di formulir pencarian/langganan dibuang sendiri; teks pendeknya tersaring batas 25 karakter.
    .replace(/<(select|textarea|button)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(/<\/?(form|input)\b[^>]*>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ");

  // Prioritaskan <article> atau <main> bila ada.
  const prefer =
    h.match(/<article[\s\S]*?<\/article>/i) || h.match(/<main[\s\S]*?<\/main>/i);
  if (prefer && stripTags(prefer[0]).length > 400) h = prefer[0];

  // Satu baris tabel menjadi satu blok "sel | sel | sel". Sebelumnya tiap sel dinilai sendiri, sehingga
  // sel pendek (angka statistik, mis. "18.800,4") terbuang oleh batas 25 karakter.
  h = h.replace(/<tr[^>]*>([\s\S]*?)<\/tr>/gi, (_m: string, isi: string) => {
    const sel: string[] = [];
    const reSel = /<(td|th)[^>]*>([\s\S]*?)<\/\1>/gi;
    let x: RegExpExecArray | null;
    while ((x = reSel.exec(isi)) !== null) { const t = stripTags(x[2]); if (t) sel.push(t); }
    return sel.length ? `<p>${sel.join(" | ")}</p>` : " ";
  });
  // Kumpulkan blok paragraf, baris tabel, dan judul.
  const blocks: string[] = [];
  const re = /<(p|li|td|th|h[1-4])[^>]*>([\s\S]*?)<\/\1>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(h)) !== null) {
    const t = stripTags(m[2]);
    if (t.length > 25) blocks.push(t);
  }
  const joined = blocks.join("\n");
  return joined.length > 200 ? joined : stripTags(h);
}

/**
 * Teks utuh dokumen untuk pemetaan formulir (ambil dokumen). SEMUA teks terlihat dipertahankan, termasuk angka
 * dan label pendek di <div>/<span> (khas slide pitch deck) dan catatan pembicara (<aside class="notes">).
 * Berbeda dari extractMain yang memilih paragraf panjang untuk bukti riset: di sini tidak ada batas panjang blok,
 * karena isian seperti "Cadangan 20% dana pool" atau "1. Asuransi" justru pendek.
 * Tiap <section> diberi penanda [Slide n] bila halaman memuat 3 section atau lebih.
 */
export function teksDokumen(html: string): string {
  let h = html
    .replace(/<head\b[\s\S]*?<\/head>/i, " ")
    .replace(/<(script|style|noscript|template|svg|button|select|nav)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ");
  h = h
    .replace(/<aside\b([^>]*)>/gi, (_m: string, a: string) => (/notes|catatan|speaker/i.test(a) ? "\n<p>Catatan pembicara: " : "\n<p>"))
    .replace(/<\/aside>/gi, "</p>\n");
  const jumlahSlide = (h.match(/<section\b/gi) || []).length;
  if (jumlahSlide >= 3) {
    let n = 0;
    h = h.replace(/<section\b[^>]*>/gi, () => `\n[Slide ${++n}]\n`);
  }
  h = h
    .replace(/<\/(td|th)>/gi, " | ")
    .replace(/<(br|hr)\b[^>]*>/gi, "\n")
    .replace(/<\/?(p|div|li|ul|ol|h[1-6]|tr|table|section|article|main|header|footer|figure|figcaption|blockquote|dt|dd|dl)\b[^>]*>/gi, "\n")
    .replace(/<[^>]*>/g, " ");
  return decodeEntities(h)
    .split("\n")
    .map((b) => b.replace(/[ \t ]+/g, " ").replace(/(\s*\|\s*)+$/, "").trim())
    // Kredit foto berlisensi terbuka bukan isi ide.
    .filter((b) => b && !/^(foto|photo)\s*:/i.test(b) && !/Wikimedia Commons/i.test(b))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Nilai JSON (array atau objek) sesudah `"kunci":` pertama yang diikuti pembuka yang diminta, dengan pemindai kurung sadar-string. */
function nilaiJson(teks: string, kunci: string, buka: "[" | "{"): unknown {
  const tanda = `"${kunci}":${buka}`;
  const awal = teks.indexOf(tanda);
  if (awal < 0) return undefined;
  const tutup = buka === "[" ? "]" : "}";
  let i = awal + tanda.length - 1, dalam = 0, str = false;
  for (; i < teks.length; i++) {
    const c = teks[i];
    if (str) { if (c === "\\") i++; else if (c === '"') str = false; continue; }
    if (c === '"') str = true;
    else if (c === buka) dalam++;
    else if (c === tutup && --dalam === 0) break;
  }
  try { return JSON.parse(teks.slice(awal + tanda.length - 1, i + 1)); } catch { return undefined; }
}

type Label = { val: number | string; label: string; unit?: string; note?: string };

/**
 * Tabel dinamis BPS (bps.go.id dan situs BPS daerah, aplikasi Next.js) tidak ada di HTML sebagai <table>: angkanya
 * dimuat dalam muatan RSC (self.__next_f.push) berformat WebAPI BPS, yaitu var, vervar, turvar, tahun, turtahun, dan
 * datacontent dengan kunci gabungan vervar+var+turvar+tahun+turtahun. Teks laman hanya berisi menu (sekitar 100 kata),
 * sehingga 18 bacaan laman BPS di log produksi gagal atau hanya membawa menu. Fungsi ini menulis ulang tabel itu
 * sebagai baris "wilayah | rincian | tahun | nilai". Kosong bila laman tidak memuat tabel.
 */
export function tabelBps(html: string): string {
  if (!html.includes("datacontent")) return "";
  let rsc = "";
  const re = /self\.__next_f\.push\(\[1,"((?:[^"\\]|\\.)*)"\]\)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) !== null) { try { rsc += JSON.parse(`"${m[1]}"`); } catch { /* potongan rusak dilewati */ } }
  const sumber = rsc.includes('"datacontent":{') ? rsc : html;
  const isi = nilaiJson(sumber, "datacontent", "{") as Record<string, number | string> | undefined;
  const vari = nilaiJson(sumber, "var", "[") as Label[] | undefined;
  const vervar = nilaiJson(sumber, "vervar", "[") as Label[] | undefined;
  if (!isi || !vari?.length || !vervar?.length) return "";
  const turvar = (nilaiJson(sumber, "turvar", "[") as Label[] | undefined)?.length ? (nilaiJson(sumber, "turvar", "[") as Label[]) : [{ val: 0, label: "" }];
  const tahun = (nilaiJson(sumber, "tahun", "[") as Label[] | undefined) || [];
  const turtahun = (nilaiJson(sumber, "turtahun", "[") as Label[] | undefined)?.length ? (nilaiJson(sumber, "turtahun", "[") as Label[]) : [{ val: 0, label: "" }];
  const baris: string[] = [];
  for (const x of vari) {
    const catatan = x.note ? stripTags(x.note).slice(0, 300) : "";
    baris.push(`Tabel BPS: ${x.label}${x.unit ? ` (satuan: ${x.unit})` : ""}.${catatan ? " " + catatan : ""}`);
    for (const v of vervar) for (const t of turvar) for (const y of tahun) for (const z of turtahun) {
      const n = isi[`${v.val}${x.val}${t.val}${y.val}${z.val}`];
      if (n === undefined || n === null || n === "") continue;
      const rinci = t.label && !/^tidak ada$/i.test(t.label) ? ` | ${t.label}` : "";
      const per = z.label && !/^tahun(an)?$/i.test(z.label) ? ` ${z.label}` : "";
      baris.push(`${v.label}${rinci} | ${y.label}${per} | ${n}`);
      if (baris.length >= 800) return baris.join("\n");
    }
  }
  return baris.length > 1 ? baris.join("\n") : "";
}

/** Ekstraksi teks utama dari HTML (jalur HTTP dan Playwright). Tabel dinamis BPS, bila ada, ditaruh di depan. */
export function extractMainText(html: string): string {
  const tabel = tabelBps(html);
  const teks = extractMain(html);
  return tabel ? tabel + "\n" + teks : teks;
}

/** Mengambil satu halaman secara utuh lalu mengekstraksi teks utamanya. */
export async function fetchPage(
  url: string,
  maxChars = 6000,
  timeoutMs = 12000,
): Promise<{ content: string; words: number }> {
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), timeoutMs);
  try {
    const res = await fetch(url, { headers: HEADERS, signal: ac.signal, redirect: "follow" });
    if (!res.ok) return { content: "", words: 0 };
    const ct = res.headers.get("content-type") || "";
    if (!ct.includes("html") && !ct.includes("text")) return { content: "", words: 0 };
    const html = await res.text();
    const text = extractMain(html).slice(0, maxChars);
    return { content: text, words: text ? text.split(/\s+/).length : 0 };
  } catch {
    return { content: "", words: 0 };
  } finally {
    clearTimeout(timer);
  }
}

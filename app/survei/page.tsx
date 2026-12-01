const FORMULIR: { href: string; judul: string; ket: string }[] = [
  { href: "/survei/sus", judul: "Kegunaan sistem (SUS)", ket: "Untuk mahasiswa yang pernah menyusun rencana usaha dan calon pendiri startup. Tiga tugas singkat, lalu 10 pernyataan." },
  { href: "/survei/praktisi/rubrik", judul: "Validasi rubrik oleh praktisi", ket: "Menilai relevansi 10 indikator kelayakan (D1a sampai D3c) dengan skala 1 sampai 4." },
  { href: "/survei/praktisi/entitas", judul: "Penilaian entitas oleh praktisi", ket: "Bagian 1: memberi kelas tanpa melihat hasil sistem. Bagian 2: menilai laporan sistem." },
  { href: "/survei/pendiri", judul: "Studi kasus calon pendiri", ket: "Persetujuan, analisis ide sendiri, SUS, dan catatan kegunaan laporan." },
];

export default function IndeksSurvei() {
  return (
    <main className="min-h-screen px-4 py-8">
      <div className="mx-auto max-w-3xl">
        <a href="/" className="text-sm text-muted hover:text-fg transition-colors">FeasiFlow AI</a>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">Formulir penelitian</h1>
        <p className="mt-3 text-[15px] leading-relaxed text-muted">
          Formulir ini mengumpulkan data evaluasi skripsi FeasiFlow AI. Isian disimpan tanpa dibagikan ke pihak lain dan hanya dipakai untuk analisis penelitian.
        </p>
        <ul className="mt-6 grid gap-3">
          {FORMULIR.map((f) => (
            <li key={f.href}>
              <a href={f.href} className="glass-card block rounded-2xl p-5 transition-colors hover:border-fg focus-ring">
                <span className="text-lg font-semibold tracking-tight text-fg">{f.judul}</span>
                <span className="mt-1 block text-[15px] text-muted">{f.ket}</span>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}

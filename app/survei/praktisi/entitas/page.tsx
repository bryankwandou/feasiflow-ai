import { entitasPraktisi } from "@/lib/survei-db";
import FormEntitas from "@/components/survei/FormEntitas";

export const dynamic = "force-dynamic";

// Hanya kode dan ringkasan yang dikirim ke peramban; id sesi hasil sistem baru diberikan /api/survei/entitas
// setelah kelas bagian 1 terkunci.
export default function HalamanEntitas() {
  const ent = entitasPraktisi().map(({ kode, ringkasan }) => ({ kode, ringkasan }));
  if (!ent.length) {
    return (
      <main className="min-h-screen px-4 py-8">
        <div className="mx-auto max-w-3xl">
          <a href="/survei" className="text-sm text-muted hover:text-fg transition-colors">Formulir penelitian</a>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">Penilaian entitas oleh praktisi</h1>
          <section className="glass-card mt-6 rounded-2xl p-6">
            <h2 className="text-lg font-semibold tracking-tight">Formulir ini belum dibuka</h2>
            <p className="mt-2 text-[15px] text-muted">Ringkasan entitas sedang disiapkan. Peneliti akan mengirim tautan ini lagi saat formulir dibuka.</p>
          </section>
        </div>
      </main>
    );
  }
  return <FormEntitas entitas={ent} />;
}

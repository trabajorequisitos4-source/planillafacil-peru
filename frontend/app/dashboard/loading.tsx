export default function Cargando() {
  return (
    <main className="min-h-screen bg-canvas px-4 py-8">
      <p role="status" className="mx-auto max-w-5xl text-muted">Cargando tu panel…</p>
      <div aria-hidden="true" className="mx-auto mt-6 grid max-w-5xl animate-pulse gap-5">
        <div className="h-28 rounded-2xl bg-line" />
        <div className="h-52 rounded-3xl bg-line" />
      </div>
    </main>
  );
}

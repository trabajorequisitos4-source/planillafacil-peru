"use client";

// Cambia entre tema claro y oscuro y recuerda la elección en este navegador.
export default function ThemeToggle() {
  function cambiar() {
    const raiz = document.documentElement;
    const tema = raiz.dataset.theme === "dark" ? "light" : "dark";
    raiz.dataset.theme = tema;
    try { localStorage.setItem("tema", tema); } catch { /* navegador sin almacenamiento */ }
  }
  return (
    <button type="button" onClick={cambiar} aria-label="Cambiar entre tema claro y oscuro" title="Tema claro / oscuro"
      className="fixed bottom-4 right-4 z-50 flex h-12 w-12 items-center justify-center rounded-full border border-line bg-surface text-ink shadow-lg transition hover:text-brand">
      <svg className="h-5 w-5 dark:hidden" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" /></svg>
      <svg className="hidden h-5 w-5 dark:block" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4 12H2M22 12h-2M5 5 3.6 3.6M20.4 20.4 19 19M19 5l1.4-1.4M3.6 20.4 5 19" /></svg>
    </button>
  );
}

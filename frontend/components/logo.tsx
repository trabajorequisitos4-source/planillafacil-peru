export default function Logo() {
  return (
    <span className="flex items-center gap-2.5">
      <svg viewBox="0 0 40 40" className="size-9 shrink-0" aria-hidden="true">
        <rect width="40" height="40" rx="11" className="fill-brand" />
        <path d="M13 10h14v20l-3.5-2.5L20 30l-3.5-2.5L13 30z" fill="#fff" />
        <path d="m16 19 3 3 5-6" fill="none" stroke="#4a55db" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span className="text-base font-extrabold leading-none tracking-tight text-ink sm:text-lg">PlanillaFácil<span className="ml-1 font-medium text-muted">Perú</span></span>
    </span>
  );
}

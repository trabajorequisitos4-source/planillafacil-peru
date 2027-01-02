import Link from "next/link";

export default function AvisoEjemplo() {
  return (
    <p className="border-b border-line bg-brand-soft px-4 py-3 text-center text-sm">
      Estás viendo un ejemplo: aquí no se guarda nada. Para trabajar de verdad, <Link href="/login" className="font-semibold text-brand underline">ingresa con tu cuenta</Link>.
    </p>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import PaginaLegal from "../../components/pagina-legal";

export const metadata: Metadata = { title: "Política de cookies | PlanillaFácil Perú" };

export default function CookiesPage() {
  return (
    <PaginaLegal titulo="Política de cookies" resumen="PlanillaFácil usa únicamente lo necesario para funcionar. No hay cookies de publicidad ni de analítica.">
      <h2>Qué se guarda en tu navegador</h2>
      <ul>
        <li><strong>Cookies de sesión</strong> (nombres que empiezan con «sb-»): las crea Supabase para mantener tu sesión iniciada y proteger tu cuenta. Son necesarias. Se eliminan al cerrar sesión o al borrar los datos del navegador; su duración máxima la fija la biblioteca de autenticación.</li>
        <li><strong>Preferencia de tema</strong> («tema», en almacenamiento local): recuerda si elegiste modo claro u oscuro. Solo se guarda cuando pulsas el botón de tema y permanece hasta que la borres.</li>
      </ul>
      <h2>¿Por qué no aparece un aviso para aceptar cookies?</h2>
      <p>Porque solo se usan elementos necesarios para el servicio que pides y una preferencia que tú activas. Si en el futuro se agregan analítica o publicidad, se pedirá tu consentimiento antes de activarlas.</p>
      <h2>Cómo borrarlas</h2>
      <p>Puedes borrarlas o bloquearlas desde la configuración de tu navegador. Si bloqueas las cookies de sesión no podrás iniciar sesión.</p>
      <p>Más información en la <Link href="/privacidad">política de privacidad</Link>.</p>
    </PaginaLegal>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import PaginaLegal, { DatosDelResponsable } from "../../components/pagina-legal";

export const metadata: Metadata = { title: "Términos y condiciones | PlanillaFácil Perú" };

export default function TerminosPage() {
  return (
    <PaginaLegal titulo="Términos y condiciones" resumen="Reglas de uso de la demostración de PlanillaFácil. Si no estás de acuerdo, no uses el servicio.">
      <h2>1. Responsable</h2>
      <DatosDelResponsable />
      <h2>2. Qué es el servicio</h2>
      <p>Una plataforma educativa en desarrollo para practicar la gestión de personal y planillas peruanas. Es gratuita: no vende productos ni cobra por el acceso.</p>
      <h2>3. Lo que no es</h2>
      <p>No emite boletas oficiales, no liquida nóminas reales, no hace pagos ni declaraciones ante SUNAT, y no sustituye la asesoría de un profesional contable o legal. Los cálculos y parámetros pueden contener errores o estar desactualizados.</p>
      <h2>4. Tu cuenta</h2>
      <ul>
        <li>Mantén en reserva tu contraseña y avisa si sospechas un acceso no autorizado.</li>
        <li>Usa solo datos ficticios.</li>
        <li>No intentes acceder a datos de otras cuentas ni afectar el funcionamiento del sitio.</li>
      </ul>
      <h2>5. Disponibilidad</h2>
      <p>El servicio puede cambiar, interrumpirse o terminar. No hay garantía de respaldo de la información: conserva tus propias copias.</p>
      <h2>6. Suspensión</h2>
      <p>Se puede restringir una cuenta que incumpla estas reglas o ponga en riesgo a otras personas.</p>
      <h2>7. Datos personales</h2>
      <p>Se tratan según la <Link href="/privacidad">política de privacidad</Link>.</p>
      <h2>8. Ley aplicable</h2>
      <p>Rigen las leyes de la República del Perú. Estos términos no limitan los derechos que la ley reconoce a los consumidores.</p>
    </PaginaLegal>
  );
}

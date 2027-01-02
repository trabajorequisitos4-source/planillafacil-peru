import type { Metadata } from "next";
import Link from "next/link";
import PaginaLegal, { DatosDelResponsable } from "../../components/pagina-legal";

export const metadata: Metadata = { title: "Política de privacidad | PlanillaFácil Perú" };

export default function PrivacidadPage() {
  return (
    <PaginaLegal titulo="Política de privacidad" resumen="Explica qué datos personales trata PlanillaFácil, para qué y cómo ejercer tus derechos, según la Ley N.° 29733 de Protección de Datos Personales y su Reglamento (Decreto Supremo N.° 016-2024-JUS).">
      <h2>1. Responsable</h2>
      <DatosDelResponsable />

      <h2>2. Aviso importante</h2>
      <p>Esta es una versión de demostración. Usa <strong>datos ficticios</strong>. No registres datos de trabajadores reales ni subas documentos reales, en especial certificados médicos u otros datos sensibles.</p>

      <h2>3. Datos que se tratan</h2>
      <ul>
        <li><strong>Cuenta:</strong> correo, contraseña (el proveedor de autenticación la guarda cifrada mediante hash) y, si lo activas, el segundo factor.</li>
        <li><strong>Empresa:</strong> razón social, RUC y datos de configuración.</li>
        <li><strong>Trabajadores registrados:</strong> nombres, documento de identidad, cargo, sueldo, fecha de ingreso, sistema de pensiones y CUSPP, carga familiar, datos de contacto y de pago.</li>
        <li><strong>Gestión laboral:</strong> asistencia, incidencias, documentos de sustento, planillas, boletas y beneficios.</li>
        <li><strong>Registros de seguridad:</strong> historial de cambios y datos técnicos de conexión que procesan los proveedores de alojamiento.</li>
      </ul>

      <h2>4. Finalidades</h2>
      <p>Crear y proteger tu cuenta, prestar las funciones de la demostración, generar cálculos y documentos de práctica, y mantener la trazabilidad y seguridad. No usamos tus datos para publicidad ni los vendemos. No tomamos decisiones automatizadas con efectos sobre las personas ni elaboramos perfiles.</p>

      <h2>5. Datos obligatorios y consecuencias</h2>
      <p>El correo y la contraseña son necesarios para tener una cuenta. Los campos marcados como obligatorios en cada formulario son necesarios para esa función; si no los proporcionas, no podrás usarla.</p>

      <h2>6. Banco de datos, destinatarios y transferencia internacional</h2>
      <p>Los datos se almacenan en la base de datos de la aplicación. Este banco de datos aún no figura como inscrito en el Registro Nacional de Protección de Datos Personales. Intervienen estos proveedores, por lo que los datos salen del Perú:</p>
      <ul>
        <li><strong>Supabase:</strong> base de datos, autenticación y archivos, en servidores de São Paulo (Brasil).</li>
        <li><strong>Vercel:</strong> alojamiento de la aplicación; el servidor se configura en São Paulo y su red de distribución opera en varios países.</li>
      </ul>
      <p>Dentro de una empresa, los datos los ven las personas autorizadas según su rol. Quien recibe un enlace privado de boleta puede abrirla mientras el enlace sea válido.</p>

      <h2>7. Conservación</h2>
      <p>Los datos se conservan mientras dure la cuenta o el proyecto académico, o hasta que solicites su cancelación, salvo que una obligación legal exija conservarlos.</p>

      <h2>8. Tus derechos</h2>
      <p>Puedes solicitar información, acceso, rectificación, cancelación y oposición, y revocar tu consentimiento, escribiendo al correo de contacto. Indica tu nombre, el correo de tu cuenta y lo que pides. Plazos máximos de respuesta, en días hábiles:</p>
      <ul>
        <li>Información: 8 días.</li>
        <li>Acceso: 20 días.</li>
        <li>Rectificación, cancelación u oposición: 10 días.</li>
      </ul>
      <p>Si no te atienden, puedes reclamar ante la Autoridad Nacional de Protección de Datos Personales del Ministerio de Justicia y Derechos Humanos.</p>

      <h2>9. Menores de edad</h2>
      <p>El servicio está dirigido a personas adultas.</p>

      <h2>10. Cookies</h2>
      <p>Consulta la <Link href="/cookies">política de cookies</Link>.</p>
    </PaginaLegal>
  );
}

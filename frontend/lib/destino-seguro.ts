/**
 * Rutas internas permitidas después de iniciar sesión o de abrir un enlace
 * de correo. Evita redirecciones abiertas.
 */
export function destinoSeguro(valor: string | null, permitidas: string[] = []): string {
  if (!valor) return "/dashboard";
  if (/^\/invitacion\/aceptar\?codigo=[0-9a-f]{64}$/.test(valor)) return valor;
  if (permitidas.includes(valor)) return valor;
  return "/dashboard";
}

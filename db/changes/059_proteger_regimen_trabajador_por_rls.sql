-- Repara fuga de metadatos entre empresas observada el 12/12/2026.
-- Antes: SECURITY DEFINER (postgres) permitía a un autenticado consultar
-- el régimen de otra empresa con solo conocer su UUID, eludiendo su RLS.
-- Después: SECURITY INVOKER respeta SELECT/RLS de public.empresas.
-- No cambia firmas, cálculos, filas, grants ni historial laboral.
ALTER FUNCTION public.regimen_para_trabajador(uuid,date) SECURITY INVOKER;
COMMENT ON FUNCTION public.regimen_para_trabajador(uuid,date) IS
  'Consulta de régimen laboral por fecha bajo la identidad del usuario; respeta RLS de empresas y no expone metadatos ajenos.';

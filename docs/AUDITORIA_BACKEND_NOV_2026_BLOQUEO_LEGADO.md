# Auditoría backend y bloqueo legado (2026-11-30)

## Hallazgos
- Supabase Free: no se cambió ninguna limitación ni configuración del plan.
- Inspeccionadas las 28 funciones SECURITY DEFINER ejecutables por authenticated antes del cambio. Las 28 contenían auth.uid(), tenían search_path vacío, y no se halló SQL dinámico explícito en su cuerpo; anon no tenía EXECUTE.
- **Esta revisión automática de metadatos NO certifica las autorizaciones de las 28 funciones**. Algunas funciones de rol y revisores requieren pruebas específicas.
- generar_planilla_demo(date) permitía la creación de una simulación sin snapshot de pensiones y fue sustituida por un error controlado con SECURITY INVOKER, preservando la firma y los registros históricos.
- Advisor después del cambio: 27 funciones SECURITY DEFINER ejecutables por authenticated.
- Avisos independientes pendientes: RLS sin políticas, extensión en public y protección de contraseñas filtradas. No se alteraron.

## Cambios y regresiones
- db/changes/044_bloquear_generador_heredado_inseguro.sql: bloquea la ruta antigua, sin borrar datos.
- db/tests/026_generador_legado_y_rls_cruzada.sql: rechazo del generador, lecturas y escrituras entre dos entornos, recuentos históricos.
- db/tests/027_rls_empresas_y_estado_pendiente.sql: ambas empresas y membresías aisladas, no se puede operar empresa no verificada.
- db/tests/028_idempotencia_inicio_demo.sql: dos llamadas no reinician la demo de 14 días.
- db/tests/029_rpc_mutaciones_cruzadas.sql: deniega cambios de asistencia, horario y ajustes de otro usuario.
- Las cuatro pruebas se ejecutaron sin excepciones en transacciones reversibles. Se corrigió previamente una prueba que comparaba cantidades bajo distintos roles RLS.

## Estado de las demás 27 funciones
Aún requieren pruebas por API/HTTP con sesiones reales y parámetros manipulados:
aprobar_version_laboral; auditar_enlace_sustento_demo; cambiar_estado_asistencia_demo; configurar_pension_demo; configurar_perfil_laboral_demo; crear_ajuste_simulacion_demo; desactivar_ajuste_simulacion_demo; designar_revisor_incidencias_demo; es_aprobador_laboral; generar_planilla_demo_con_pension; guardar_captura_escenario_demo; guardar_control_calidad_demo; iniciar_prueba_gratuita; invitar_validador_normativo_demo; listar_evidencias_normativas_demo; listar_revision_incidencias_demo; listar_tasas_laborales_pendientes; presentar_evidencia_normativa_demo; programar_horario_demo; puede_leer_sustento_incidencia; puede_operar_empresa; registrar_incidencia_asistencia_demo; registrar_sustento_incidencia_demo; responder_invitacion_revision_demo; responder_validador_normativo_demo; revisar_evidencia_normativa_demo; revisar_incidencia_demo.

## Pendiente antes de operar nóminas reales
1. Auditoría de autorizaciones de RPC, roles e invitaciones.
2. Acceso HTTP real de dos cuentas y comprobación de archivos privados.
3. Pruebas de concurrencia e historial.
4. Revisión profesional del motor laboral peruano, casos límite y vigencias.
5. Adaptar el botón antiguo de generar planilla: debe informar que la ruta obsoleta está bloqueada.
6. Fusionar los PR solo después de CI, QA y aprobación.

Las pruebas usan identidades simuladas con SET ROLE y auth.uid() en transacciones ROLLBACK. No prueban el flujo completo desde un navegador. La demo pertenece al usuario, no es aún una nómina empresarial real.

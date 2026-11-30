# Sprint — revisión integral y trazabilidad mensual de planillas

## Cambios implementados
1. `db/changes/030_control_calidad_mensual.sql`: función read-only `control_calidad_planilla_demo(p_periodo)`, con 10 controles por mes sobre trabajadores, tasas ONP/AFP, días de asistencia no registrados, revisiones pendientes, incidencias fuera de jornada, estado del periodo, ajustes educativos, cobertura documental, matriz legal y bloqueo de emisión completa.
2. `db/changes/031_capturas_control_calidad.sql`: copias técnicas inmutables del diagnóstico, con JSONB, hash SHA-256, autor, instante, etiqueta y límite de 20 por demo y periodo. RLS de lectura del propietario; nadie puede insertar directamente desde el cliente. Un trigger rechaza UPDATE/DELETE ordinarios.
3. `db/changes/032_control_calidad_fecha_lima.sql`: usa calendario diario efectivo en vez de sumar todo el mes. El control distingue **pendientes hasta hoy (hora de Lima)** de **programaciones futuras**. No confunde días futuros ni ausencia de registro con inasistencias o descuentos.
4. UI `/demo/control-calidad`: tablero por áreas y enlaces a cada pantalla donde se corrigen o revisan datos. Permite guardar una captura, consultar historial y exportar CSV.
5. UI `/demo/historial-control-calidad`: capturas con etiqueta, fecha, alertas, detalle de 10 controles, hash y exportación.
6. Descargas privadas `/demo/control-calidad/exportar?periodo=YYYY-MM` y `/demo/historial-control-calidad/exportar/[id]`: exigen autenticación y RLS, sin caché; separador de punto y coma, BOM UTF-8, sanitización de texto frente a fórmulas de hojas de cálculo; advertencia visible de NO apto para pago.
7. Enlace a tablero desde `/demo/planillas`.

## Diagnósticos verificados el 29/11/2026 (Lima)
- Noviembre: 6 trabajadores, 111 días programados sin registro hasta hoy y 6 programados futuros; 7 incidencias sin revisar, 1 ajuste de simulación activo. Tasas pensionarias de noviembre permiten simular, pero **no** emitir nómina legal completa.
- Diciembre: 138 días programados futuros y ninguno vencido; tasas pensionarias del mes no aprobadas; emisión integral bloqueada.
- El dato inicial de 117 días sin registro corresponde a la suma de **todo noviembre**, antes de distinguir los 6 días posteriores al 29 de noviembre.

## Seguridad y QA
- `db/tests/017_control_calidad_y_capturas.sql`: 10 controles, bloqueo integral, separación de días futuros, snapshot/huella, aislamiento entre usuarios y bloqueo de actualización, todo con `ROLLBACK`.
- Se preservan las planillas históricas; no se guarda ninguna captura creada en QA.
- `control_calidad_planilla_demo` es SECURITY INVOKER; la RPC de captura tiene validación de propietario, `auth.uid()` y demo activa. `anon` no tiene EXECUTE.
- La inmutabilidad es operativa: administradores de base pueden alterar DDL si tuvieran privilegios suficientes.
- **El informe no es un guardia global de generación**: algunas RPC heredadas siguen siendo ejecutables y necesitan auditoría o desactivación dirigida en una futura etapa. No se revocaron sin revisar las dependencias de UI y datos.
- Las nuevas rutas aún requieren prueba funcional en navegador autenticado; CI verifica compilación, no recorrido de usuario.

## Riesgos y siguientes pasos
1. Auditar con prioridad los endpoints antiguos `generar_planilla_demo` y `generar_planilla_demo_con_pension` antes de usar este sistema para liquidación real. Sus permisos actuales no bastan para garantizar integridad legal.
2. Continuar validación de bases EsSalud, renta quinta, CTS y gratificaciones con especialistas; no activar reglas por inferencia.
3. Probar carga/descarga y dos sesiones con distintos roles en navegador; documentar resultados.
4. Revisar advertencias de Supabase Security Advisor, incluidos `SECURITY DEFINER` expuestos, extensión `btree_gist` pública y configuración de autenticación.

# Revisión independiente de evidencias normativas (piloto)

## Finalidad
Separar la **revisión de la existencia/calidad de una evidencia** de la **aprobación legal/contable de una clasificación**. No existe flujo de publicación en esta versión: ningún expediente revisado habilita bases ONP/AFP, EsSalud, renta quinta, CTS ni gratificaciones.

## Componentes
- `demo_validadores_normativos`: invitación propia del flujo normativo; diferente de revisores de incidencias, para no conceder acceso a trabajadores ni expedientes de asistencia.
- `demo_expedientes_normativos`: una fuente HTTPS, regla versionada, ámbito, explicación, propietario autor, decisión irreversible y revisor firmante.
- `demo_normativa_auditoria`: invitaciones, aceptación/rechazo, revocación, creación y decisiones. Trigger de inmutabilidad operativa.
- RPCs para invitar, responder, presentar, listar, revisar; contador `reporte_control_normativo_demo()`.
- Interfaz `/demo/revision-normativa`: presentación por concepto y base, invitaciones y cola de decisiones.
- Interfaz `/demo/auditoria-normativa`: historial visible únicamente para el propietario.
- Accesos desde la matriz `/demo/conceptos-laborales` y el diagnóstico de planilla.

## Seguridad
El dueño invita solo a una cuenta existente con correo confirmado. La cuenta invitada debe aceptar expresamente. El autor y propietario no pueden revisar la misma evidencia. El revisor solo ve los datos mínimos de los expedientes de la demo aceptada, no trabajadores ni planillas. La revocación se verifica directamente en SQL y corta futuras consultas. Las RPCs `SECURITY DEFINER` fijan `search_path=''`, restringen ejecución a authenticated y validan `auth.uid()` y las autorizaciones; por defecto anon no puede ejecutarlas. Las tablas tienen RLS y carecen de escritura directa desde authenticated.

Una decisión `EVIDENCIA_REVISADA` significa únicamente que el revisor dejó constancia de examinar la referencia. No significa `REGULA_AFECTO`, `VALIDADO_PARA_PAGO` ni `PUBLICADO`, estados inexistentes en este piloto.

## Pruebas
`db/tests/015_revision_documental_normativa.sql` comprueba con rol autenticado y transacción revertida: creación, autorrevisión bloqueada, falta de acceso previa a aceptación, consentimiento, decisión, bloqueo de segunda decisión, estado de cálculo siempre bloqueado, revocación, lectura RLS y auditoría inmutable. Conserva las planillas históricas y no deja delegaciones ni expedientes de prueba.

## Pendientes antes de cualquier nómina productiva
- Diseñar aprobación legal y contable por **dos especialistas distintos** del autor y del revisor documental, con fecha, régimen laboral y fuente verificada.
- Para cada concepto, disponer del sustento legal por cada una de las seis bases; no se pueden copiar propiedades de EsSalud hacia ONP/AFP ni hacia renta quinta.
- Comparar normas vigentes, excepciones, topes y periodicidad; auditar actualizaciones anuales y retroactivas.
- Crear motor separado que solo consuma reglas `PUBLICADAS` aprobadas, y pruebas contables que confronten boletas reales anonimizadas.
- Validar la interfaz con dos sesiones reales; GitHub Actions solo verifica lint/compilación, no navegabilidad.
- Gestionar legitimidad y persistencia del contenido de URL externas, no solo la URL; evitar usar páginas no oficiales.

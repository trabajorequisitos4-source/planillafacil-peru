# Expedientes con documentos de sustento privados — 2026-11-29

## Arquitectura preparada
- **Supabase Storage**: bucket privado `sustentos-incidencias-demo`, no público. Tipos permitidos: PDF, JPEG y PNG. Máximo 5 MiB por archivo.
- **Metadatos:** `public.demo_sustentos_incidencias` vincula un archivo a una incidencia y demo, con nombre, tipo, tamaño, nota y autor. La tabla es de solo lectura para el cliente, con RLS por propietario o revisor autorizado que aceptó la invitación.
- **Carga:** la pantalla `/demo/sustentos` usa el cliente Supabase autenticado. El objeto recibe una ruta aleatoria `<demo_uuid>/<incidencia_uuid>/<uuid>.<ext>` y se carga sin sobrescritura. Se comprueba tamaño, tipo declarado y firma básica PDF/JPEG/PNG; al terminar, la RPC `registrar_sustento_incidencia_demo` valida pertenencia, vigencia y que la incidencia siga pendiente, y verifica la existencia, tamaño y MIME del objeto.
- **Consulta:** la ruta `/demo/sustentos/archivo/[id]` exige sesión, consulta metadatos con RLS y genera un enlace firmado **de 60 segundos**. La pantalla de revisión muestra documentos vinculados a cada registro.
- **Revisor:** puede leer solo si posee una delegación activa **y aceptada**. No obtiene acceso global a planillas ni a Storage de otras demos.

## Pruebas ejecutadas
- Bucket `public=false`, 5 MiB, MIME limitados.
- Políticas Storage: INSERT dueño de demo con incidencia pendiente, SELECT de archivos registrados y autorizados, DELETE solo de objetos huérfanos.
- La RPC rechaza registrar rutas de archivos inexistentes.
- Otro usuario sin invitación no obtiene acceso; una invitación no aceptada tampoco. Tras aceptar, la verificación habilita la lectura; después de la revocación se bloquea. Todo se probó en transacción revertida.
- Sin INSERT directo a metadatos desde authenticated; anon no puede registrar documentos.
- No se cargaron archivos reales ni se alteraron planillas.

## Limitaciones y riesgos antes de producción
- **No se ha ejecutado una prueba de carga/descarga real con un navegador autenticado**. El paso binario de Supabase Storage y el comportamiento del enlace firmado requieren una prueba funcional.
- No hay antivirus, CDR, análisis de PDFs ni validación de documentos de identidad. Los bytes se comprueban de forma básica en el navegador pero esta comprobación no sustituye un análisis de seguridad.
- Una carga exitosa cuyo registro de metadatos falle puede dejar un archivo huérfano privado; implementar limpieza automática y métricas.
- Enlaces firmados continúan siendo utilizables hasta su vencimiento de 60 segundos aun cuando cambie la autorización. No compartir enlaces.
- Bucket privado no equivale a expediente legal ni a archivo regulatorio apto para producción; diseñar retención, encriptación y eliminación conforme a la ley de protección de datos.
- El revisor con acceso aceptado ve los archivos de las incidencias de la demo; para uso real limitar por expediente/rol, documentar quién accedió y exigir autorización empresarial.
- El código SQL está aplicado como migración remota de Supabase `sustentos_incidencias_storage_privado_v1`. Su SQL completo aplicado se recuperó del historial remoto y quedó versionado en `db/changes/019_sustentos_storage_privado.sql`. Los esquemas base anteriores deben existir para reproducirlo.

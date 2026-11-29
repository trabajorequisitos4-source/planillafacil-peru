# Control documental y auditoría de acceso — demostración

Se añadió una tabla de eventos `demo_sustentos_accesos` que registra el identificador de documento, la cuenta autenticada y el instante de **emisión de un enlace firmado de 60 segundos**. No demuestra que se haya descargado o abierto el archivo.

La ruta `/demo/sustentos/archivo/[id]` primero verifica la sesión, consulta metadatos con RLS, genera el enlace temporal, registra la emisión mediante la RPC autorizada `auditar_enlace_sustento_demo` y solo entonces redirige al enlace. Si la auditoría falla, se niega la redirección. El propietario consulta hasta 100 eventos recientes en `/demo/auditoria-sustentos`.

La subida se bloquea cuando el periodo correspondiente está `CERRADO`, tanto en la política de Storage como en la función de registro. La eliminación de objetos huérfanos también exige que la incidencia sea propia, pendiente y pertenezca a un periodo no cerrado. Si una subida termina pero falla el registro, el cliente intenta eliminar el objeto huérfano. Si falla la compensación, informa el error sin compartir el enlace.

## Pruebas
- Autorización de auditoría para propietario y rechazo de otro usuario.
- Bloqueo de creación de sustento en un mes cerrado.
- Clientes autenticados sin INSERT directo en tabla de eventos; anon sin ejecución de la RPC.
- Todas las pruebas SQL contenidas en una transacción `ROLLBACK`, sin alterar las planillas ni documentos reales.
- Archivo SQL: `db/tests/010_auditoria_sustentos.sql`.

## Limitaciones
- Los enlaces firmados son accesibles por quien tenga el URL hasta que caduque; revocar el rol no invalida enlaces previamente emitidos de manera instantánea. Las políticas de Storage se comprueban cuando se firma el enlace, según documentación de Supabase.
- Se audita **la emisión de enlace**, no la transferencia efectiva de bytes.
- No hay escáner antivirus, limpieza automatizada de objetos huérfanos que sobrevivan a la compensación ni controles de retención suficientes para uso real.
- No se ha probado una carga/descarga real desde sesión de navegador; solo las funciones y controles SQL y compilación frontend.

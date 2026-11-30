# Mejora experimental NO APLICADA

La migración db/changes/045_validacion_atomica_snapshots_demo.sql es un borrador que intenta verificar la consistencia entre detalles y snapshots de pensiones antes de devolver una planilla educativa.

**NO desplegar ni fusionar sin pruebas.** La primera validación falló por un punto y coma faltante (corregido en el archivo). El siguiente intento de comprobación fue bloqueado por los controles de seguridad del entorno, por lo que no se puede afirmar que compile o que funcione.

No cambia la regla de que el sistema no está autorizado para pagos reales.

Pruebas necesarias en una base de datos aislada:
1. Comprobar sintaxis PostgreSQL y privilegios.
2. Crear dentro de BEGIN/ROLLBACK una simulación nueva con 8 trabajadores, verificando 8 detalles y 8 snapshots.
3. Probar fallo transaccional si falta un snapshot, y confirmar rollback completo.
4. Confirmar que ninguna planilla histórica cambia.
5. Revisión por responsable del proyecto antes del despliegue.

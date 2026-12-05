# Sprint 3 — piloto MYPE

Base: 7bef6952212654745e3be0759e8a5992e1794c3f. No modificar producción ni el entorno demo.

## Alcance
Micro y pequeña empresa peruana, con régimen laboral efectivo acreditado por trabajador. Conservar régimen general para derechos adquiridos y compatibilidad futura; bloquear casos especiales no soportados. No inferir régimen por tamaño ni por declaración REMYPE sin verificación.

## Integración
Reutilizar empresas, empresa_usuarios, trabajadores, historial_laboral y parametros_laborales_versiones. Resolver vigencias por periodo y bloquear huecos, solapamientos, cambios intramensuales no soportados y parámetros sin aprobación. No reutilizar IDs ni datos de demo en empresas. Separar reglas por régimen, concepto y vigencia. Importes monetarios en numeric, snapshots inmutables y aislamiento por empresa.

## Criterios de aceptación
- Registro de empresa y trabajador existente sin regresiones.
- Previsualización mensual con sueldo, ONP/AFP, aportes empresariales, asignación familiar y quinta cuando corresponda; sin asumir cero ante datos faltantes.
- CTS, gratificación y vacaciones según régimen efectivo y derechos adquiridos; bloquear supuestos no soportados.
- Permisos por empresa y rol, pruebas de acceso cruzado y de revocación.
- Parámetros legales contrastados con fuentes oficiales y aprobados antes de calcular.
- Pruebas con datos sintéticos, casos límite, redondeo, idempotencia y cambios de vigencia.
- Boleta de prueba marcada SIMULACIÓN, sin emisión oficial ni pagos.
- Validación de navegador y base aislada antes de integrar o desplegar producción.

## Estado
Documento de alcance, no implementación del motor ni certificación legal. Pendiente identificar entorno de pruebas aislado y ejecutar regresión de sprints 1 y 2.

# Matriz laboral versionada — PlanillaFácil Perú (prototipo)

## Alcance
Se creó una capa separada del simulador educativo de ajustes `EXTRA_DEMO`, `AJUSTE_MAS_DEMO` y `AJUSTE_MENOS_DEMO`. Esta nueva matriz contiene conceptos laborales identificados en normativa peruana, pero **todavía no aplica esas clasificaciones a pagos ni calcula aportes nuevos**.

## Conceptos iniciales
- Sueldo básico.
- Asignación familiar.
- Trabajo en sobretiempo.
- Movilidad condicionada para fines de trabajo.
- Gratificación extraordinaria.

Cada concepto conserva un intervalo de vigencia `[vigente_desde,vigente_hasta)` sin superposición, fuente de referencia y explicación. El inicio 2026-11-01 es una **referencia del catálogo de prueba**, no fecha de entrada en vigor de la norma.

## Bases separadas
`afecta_onp`, `afecta_afp`, `afecta_essalud`, `afecta_renta_quinta`, `afecta_cts`, `afecta_gratificaciones`. Se representan con `NULL` cuando aún no están validadas. **NULL no significa FALSE**. Todas las reglas actuales tienen `estado=PENDIENTE_VALIDACION`, seis bases NULL y `habilitado_para_calculo=false`.

Se prohíbe por CONSTRAINT escribir porcentajes o clasificaciones afectas/no afectas en esta fase. Antes de habilitar conceptos legalmente verificados deberá diseñarse una migración posterior con:
- evidencia oficial por base y fecha, incluyendo aclaración del régimen laboral;
- revisión humana y doble aprobación, identidad del responsable y control de versiones;
- reglas de cálculo separadas para cada base;
- pruebas de casos concretos y excepciones;
- garantía de que ninguna regla DRAFT afecte snapshots o planillas.

## Fuentes oficiales de referencia
- SUNAT: remuneración y conceptos afectos a EsSalud: https://orientacion.sunat.gob.pe/05-base-imponible-y-conceptos-afectos-aporte-essalud
- SUNAT: conceptos no afectos a EsSalud y condiciones de trabajo: https://orientacion.sunat.gob.pe/06-conceptos-no-afectos-al-aporte-essalud
- SUNAT: clasificaciones no remunerativas: https://orientacion.sunat.gob.pe/10-conceptos-no-afectos-essalud
- MTPE: guía de CTS y componentes computables: https://cdn.www.gob.pe/uploads/document/file/8050277/6757898-guia_compensacion_tiempo_servicios.pdf?v=1747167296
- MTPE: guía de gratificaciones: https://cdn.www.gob.pe/uploads/document/file/3321103/guia_gratificaciones.pdf

Estas fuentes orientan la revisión y no justifican automáticamente cada base marcada. No se han establecido tasas para otros periodos.

## Implementación
- Tablas `catalogo_conceptos_laborales_demo`, `conceptos_laborales_reglas_demo`.
- Función `matriz_conceptos_laborales_demo(date)` `SECURITY INVOKER`.
- Políticas RLS de lectura solo para usuarios autenticados; sin escrituras del cliente.
- UI `/demo/conceptos-laborales` con matriz ONP, AFP, EsSalud, renta quinta, CTS y gratificaciones, más criterio y fuente.
- Enlace desde `/demo/planillas`.
- Pruebas SQL en `db/tests/013_matriz_conceptos_laborales.sql`, con `ROLLBACK`.

## Limitación principal
**No apto para planillas de producción.** Los cálculos ONP/AFP existentes permanecen en el motor pensionario versionado; esta matriz no altera sus tasas, el pago ni el historial.

# Capturas, historial y exportación de escenarios — noviembre 2026

## 1. Capturas inmutables
- Nueva tabla `demo_escenarios_capturas` con RLS: el dueño puede consultar, pero no editar ni borrar.
- RPC `guardar_captura_escenario_demo` valida sesión, demo activa, periodo, etiqueta y máximo 20 capturas por mes; registra total de empleados, bases, aportes pensionarios, ingresos y reducciones hipotéticas.
- Guarda el desglose **JSONB exacto** calculado, la cuenta responsable y una huella SHA-256 del contenido. La huella no sustituye una firma digital.
- Un trigger rechaza UPDATE y DELETE ordinarios. La captura no es una planilla legal.

## 2. Historial
- `/demo/historial-escenarios`: lista capturas de un periodo, abre el desglose que existía al guardarlas y consulta ajustes activos/inactivos y eventos de auditoría.
- Una modificación posterior de ajustes cambia el escenario en vivo, **no** una captura anterior.
- El historial limita capturas a 20 y eventos de auditoría a 500 por consulta (podría paginarse en producción).

## 3. Exportación CSV privada
- `/demo/escenarios-planilla/exportar?periodo=YYYY-MM`: CSV del cálculo *actual*, autenticado y sin caché.
- `/demo/historial-escenarios/exportar/[id]`: CSV de la *captura histórica*; SELECT con RLS.
- Separador punto y coma, UTF-8 con BOM, cabecera de advertencia de simulación, escapado de comillas y protección de texto que pueda interpretarse como fórmula de hoja de cálculo. Las columnas numéricas legítimas admiten importes negativos.
- Ni la consulta ni la exportación crean o modifican planillas.

## Pruebas SQL
- Una captura coincide con la suma viva existente al inicio de la prueba; esto **no supone** que haya cero ajustes preexistentes.
- Después de añadir temporalmente un ajuste S/80, el escenario vivo aumenta S/80 pero la captura permanece igual.
- Se rechaza un UPDATE privilegiado por trigger.
- Otra cuenta autenticada sin demo no puede crear ni consultar capturas del propietario.
- Se revertieron ajustes y capturas de prueba. Las planillas históricas no se alteraron.
- `db/tests/012_capturas_escenarios.sql` reproduce la regresión.

## Limitaciones
- La compilación automática verifica lint/Build, no la experiencia de descarga con un navegador autenticado; confirmar este flujo antes de producción.
- Los escenarios no reconocen conceptos remunerativos oficiales, bases fiscales, EsSalud, renta quinta, CTS, gratificaciones o deducciones legalmente permitidas.
- Las capturas son evidencia técnica de una simulación, no documentos contables ni boletas electrónicas.
- El rol privilegiado de la base de datos siempre puede alterar el DDL y eliminar el trigger; esto es inmutabilidad operativa, no WORM certificado.

# Estado de los 10 pendientes del motor legal — PlanillaFácil Perú (29/11/2026)

**ADVERTENCIA: PROTOTIPO ACADÉMICO. NO APTO PARA PAGO, EMISIÓN DE BOLETAS, PLAME NI CÁLCULO OFICIAL.** Este sprint implementa parámetros de referencia, una matriz por trabajador, escenarios limitados y bloqueos explícitos. No sustituye una liquidación contable.

## Cambios técnicos
- `db/changes/033_parametros_regimenes_laborales.sql`: referencias 2026 RMV S/1230 desde octubre, UIT S/5500 para 2026, EsSalud 9%, asignación familiar 10% y recargos de horas extras 25%/35%. Se fija cierre técnico **31/12/2026**, sin inferir parámetros de 2027.
- `demo_perfiles_regimen_laboral`: declaración expresa GENERAL_728, MICRO_REMYPE, PEQUENA_REMYPE o PENDIENTE, con jornada diaria y acreditación familiar. Ningún trabajador tiene régimen precargado ni se marca como legalmente verificado mediante estas pantallas.
- `db/changes/034_motor_componentes_laborales_referencial.sql` y correcciones 035/036: RPC `simular_componentes_laborales_demo(trabajador,periodo,datos)`, **read-only**, con once resultados que cubren los diez pendientes. La nocturnidad se distingue del sobretiempo.
- `db/changes/037_auditoria_perfiles_laborales.sql`: inmutabilidad operativa del historial, propietario único y restricción de verificación hasta diseñar aprobación legal.
- `/demo/motor-laboral`: interfaz para configurar supuestos y consultar resultados separados, sin guardar ni modificar planillas.
- `/demo/auditoria-perfiles-laborales`: historial de modificaciones por propietario.

## Alcance, limitaciones y datos que FALTAN para cada pendiente

| Tema | Prototipo construido | Imprescindible para liquidación real |
|---|---|---|
| 1. Régimen laboral | Perfil explícito por trabajador, con estados general/MYPE/pendiente; no aprobado automáticamente | Empresa y RUC, REMYPE verificado y su fecha, tipo de contrato, jornada, fecha de incorporación y transiciones, régimen especial y derechos adquiridos |
| 2. EsSalud | Referencia 9% **a cargo del empleador**, usando base suministrada y mínimo RMV en ejemplo general/pequeña con jornada declarada | Bases afectas, aseguramiento, EPS, modalidades de jornada, regímenes especiales y trabajadores protegidos |
| 3. Renta quinta | Cálculo **anual teórico**, 7 UIT y escala 8/14/17/20/30 | Retenciones previas, rentas de otros empleadores, proyección mensual, gratificaciones, meses de cálculo, créditos y regularizaciones. **NO hay retención mensual** |
| 4. Asignación familiar | RMV × 10%=S/123 como ejemplo para régimen general con acreditación ficticia | Sustento familiar real y vigencia, dependencia/edad, condiciones específicas por régimen, acumulación con otros derechos |
| 5. Horas extra y nocturnidad | Valor hora supuesto y sobretasas por una sola jornada: 125%/135%; nocturnidad separada pero **bloqueada** | Registro diario, horarios, horas dentro y fuera de jornada, tipo de turno, remuneración computable, horario nocturno y sus mínimos |
| 6. Tardanzas, faltas, permisos y licencias | **Sin descuentos automáticos**, conexión conceptual con revisión de incidencias existente | Ausencia justificada o injustificada, días laborables, parte médico/licencia, autorización y reglas laborales con auditoría |
| 7. CTS | Estimador **simplificado** por meses, remuneración supuesta y sexto de gratificación; micro sin importe | Semestres, días, regularidad de componentes, horas mínimas, remuneraciones variables, transiciones MYPE, depósitos anteriores |
| 8. Gratificaciones | Estimador simplificado por meses completos en general/pequeña, sin bonificación extraordinaria; micro sin importe | Semestres exactos, tiempo de servicio, suspensiones, régimen histórico, derecho adquirido y bonificación EsSalud/EPS |
| 9. Vacaciones | Días proporcionales teóricos, general 30/MYPE 15, **no saldo exigible ni remuneración** | Récord vacacional anual, días efectivos, vacaciones gozadas/adelantadas, jornadas y excepciones, indemnización si corresponde |
| 10. Liquidación por cese | Estado **BLOQUEADO** que explica los campos obligatorios | Fecha y causal de cese, indemnizaciones, saldos de CTS/gratificación, vacaciones y otros conceptos, pagos previos y revisión del contador |

## Ejemplo reversible comprobado
Carlos con sueldo S/1500, régimen GENERAL hipotético y jornada de 8 h, noviembre 2026:
- EsSalud **costo empresarial referencial** S/146.07 si se declara expresamente una base afecta de S/1623 (sueldo S/1500 + asignación familiar ilustrativa S/123). Sin base total confirmada, el motor NO da importe.
- Asignación familiar **ejemplo** S/123.
- Primera y segunda hora extra + una siguiente **de una jornada hipotética**: S/24.06.
- Para ingreso anual de quinta **hipotético S/100000**, impuesto anual teórico S/6960 (NO retención mensual).
- CTS simplificada para 3 meses con supuestos de gratificación anterior cero: S/405.75.
- Gratificación simplificada para 3 meses: S/811.50.
- Vacaciones proporcionales meramente teóricas para 3 meses: 7.5 días.

**Estos importes NO se suman ni se contabilizan automáticamente en la planilla**: sus bases, condiciones y periodos no están acreditados. El archivo `db/changes/039_essalud_base_explicita.sql` exige base total ingresada y nunca presupone que el sueldo básico sea suficiente cuando hay conceptos adicionales. Se realizaron pruebas en transacciones ROLLBACK; cero perfiles o liquidaciones de QA persistidos y dos planillas históricas preservadas.

## Quinta categoría mensual: avance adicional

Se implementó `public.simular_quinta_mensual_demo(trabajador,periodo,remuneracion_mensual,ingresos_anteriores,gratificaciones_ordinarias,retenciones_corte)` usando los divisores mensuales publicados por SUNAT:

- Enero-marzo: impuesto anual proyectado / 12.
- Abril: (impuesto proyectado - retenciones enero-marzo) / 9.
- Mayo-julio: (impuesto proyectado - retenciones enero-abril) / 8.
- Agosto: (impuesto proyectado - retenciones enero-julio) / 5.
- Septiembre-noviembre: (impuesto proyectado - retenciones enero-agosto) / 4.
- Diciembre: diferencia anual menos retenciones enero-noviembre.

La función **requiere que los cuatro importes sean declarados explícitamente** y solo utiliza la UIT 2026; no inventa ingresos, no calcula bonificaciones extraordinarias en el mes ni se integra en PLAME. El resultado se marca siempre `bloquea_emision=true`. Interfaz en la misma página `/demo/motor-laboral`, archivo `quinta-mensual.tsx`.

Casos de prueba con datos ficticios reversibles:
- Enero, ingreso proyectado 12 × S/6000: impuesto anual S/3040; retención mensual ilustrativa S/253,33.
- Septiembre, proyección S/120000 y retenciones al corte S/4000: impuesto anual S/9760; retención del mes S/1440.
- Diciembre, proyección S/120000 y retenciones S/9000: retención del mes S/760.
- El empleado del test ingresó realmente en noviembre, por lo que **únicamente durante el ROLLBACK de QA** se simuló su fecha de ingreso anterior a 2026. La fecha original quedó conservada.

Fuente oficial: https://personas.sunat.gob.pe/trabajador-dependiente/como-me-deben-hacer-retencion-impuesto

Test: `db/tests/020_quinta_mensual_2026.sql`. Falta la integración con históricos fiscales verificables y conciliación de situaciones especiales. Esto **no equivale a una retención legal declarable**.

## Seguridad
- Función de simulación `SECURITY INVOKER`, restringida a `authenticated`, `auth.uid()` y propietario de demo activa. Sin escritura de planillas.
- Función de configuración de perfiles con comprobación de propiedad, `SECURITY DEFINER SET search_path=''`, ejecución solo para usuarios autenticados y estado `regimen_verificado=false` forzado.
- RLS en tablas y auditoría; el cliente no puede insertar directamente ni alterar el historial.
- En 2027 el simulador no hereda las tasas de 2026; devuelve un único bloqueo de parámetros.
- Se rechazan claves arbitrarias como `descuento_automatico`; cese e inasistencias sin importe.
- Para regímenes MYPE sin historial completo, ausencia de cuantificación **no significa S/0 legal**.

## Referencias oficiales
- RMV 2026: https://www.elperuano.pe/noticia/305879-desde-hoy-rige-la-nueva-rmv-sueldo-minimo-sube-a-s-1230-y-cambia-otros-conceptos-laborales
- UIT 2026: https://www.gob.pe/institucion/mef/noticias/1314665-mef-establece-en-s-5500-el-valor-de-la-uit-para-el-ano-2026
- EsSalud: https://orientacion.sunat.gob.pe/07-tasa-y-calculo-del-aporte-al-essalud
- Quinta SUNAT: https://personas.sunat.gob.pe/trabajador-dependiente/declaracion-pago
- Asignación familiar: https://www.gob.pe/institucion/mtpe/normas-legales/3958837-003-2023-tr
- Sobretiempo SUNAFIL: https://www.gob.pe/institucion/sunafil/noticias/1100081-conoce-las-diferencias-entre-trabajo-forzoso-y-trabajo-en-sobretiempo
- Vacaciones SUNAFIL: https://www.gob.pe/institucion/sunafil/noticias/889227
- Gratificaciones SUNAFIL: https://www.gob.pe/institucion/sunafil/noticias/1413450-mas-de-9-000-denuncias-recibio-la-sunafil-por-falta-de-pago-de-la-gratificacion
- Liquidación MTPE: https://www.gob.pe/72288-calcula-tus-beneficios-sociales
- MYPE y REMYPE: https://www.gob.pe/institucion/sunafil/noticias/1159072-trabajas-en-una-mype-conoce-

## Pendientes antes de decir “completo”
- Verificación de regímenes y contrato por trabajador con documentos reales.
- Cálculo mensual de retención quinta con historia anual completa.
- Afectación diferenciada de conceptos a ONP, AFP, EsSalud, CTS y gratificaciones, con aprobación jurídica.
- Cálculo de vacaciones/CTS/gratificaciones por días reales, pagos previos, suspensiones, condiciones extraordinarias y regímenes especiales.
- Liquidación real de cese y sus indemnizaciones.
- Pruebas end-to-end con dos sesiones, conciliación contable y evaluación profesional.
- Auditar y proteger funciones heredadas de generación de planillas; esta simulación no impide que las antiguas RPC de demostración existan.

**La fase lograda es un motor de escenarios y bloqueo de datos faltantes, no la implantación ni certificación total de los diez conceptos.**

# Fuentes laborales oficiales — diciembre 2026 (revisión pendiente)

**Elaboración:** 12/12/2026. **Estado: EVIDENCIA DOCUMENTAL, NO APROBACIÓN NORMATIVA.** No se han actualizado parámetros vigentes en Supabase con este documento.

Las cifras siguientes se usaron solo como contraste preliminar de las pruebas. Antes de autorizar una nómina real se requiere que un responsable normativo revise la fuente primaria completa, el régimen de cada trabajador y la vigencia correspondiente. Los campos del sistema `parametros_laborales_versiones` deben contar con `APROBADO` por el flujo de autorización; nunca inferir ese estado del contenido de este archivo.

| Concepto | Dato contrastado | Vigencia y alcance | Fuente oficial |
|---|---|---|---|
| Remuneración Mínima Vital (RMV) | S/ 1,230 | Primer tramo desde 01/10/2026, régimen privado. El segundo tramo a S/ 1,300 se dispone mediante norma **posterior prevista en 2027**, no es la RMV vigente a diciembre de 2026. | [D. S. 015-2026-TR, El Peruano](https://busquedas.elperuano.pe/dispositivo/EX/2559163-1) |
| UIT | S/ 5,500 | Ejercicio 2026 desde 01/01/2026. | [D. S. 301-2025-EF, El Peruano](https://busquedas.elperuano.pe/dispositivo/NL/2469116-1/) |
| EsSalud regular | 9 % | A cargo del empleador; base mensual asegurable no menor a RMV para trabajadores dependientes ordinarios. Revisar excepciones y EPS. | [EsSalud](https://www.gob.pe/218-aportes), [SUNAT](https://orientacion.sunat.gob.pe/07-tasa-y-calculo-del-aporte-al-essalud) |
| ONP / SNP | 13 % | Retención al trabajador dependiente de la actividad privada según cobertura. | [SUNAT](https://www.gob.pe/7944-aportes-a-la-onp-recaudados-por-sunat) |
| AFP / SPP | Aporte obligatorio, prima de seguro, comisión y tope de base asegurable según periodo y administradora. | **No usar una tasa única universal**: verificar mes de devengue 2026-12, AFP y comisión aplicable por trabajador. | [SBS: comisiones y primas](https://www.sbs.gob.pe/app/spp/empleadores/comisiones_spp/paginas/comision_prima.aspx) |
| Quinta categoría | Deducción de 7 UIT y tasas progresivas acumulativas 8 %, 14 %, 17 %, 20 % y 30 % según tramos. | El cálculo **mensual** exige proyección, gratificaciones/extraordinarios e historial de retenciones; no se certifica solo con el cálculo anual. | [SUNAT: declaración y cálculo](https://personas.sunat.gob.pe/trabajador-dependiente/declaracion-pago), [SUNAT: procedimiento mensual](https://orientacion.sunat.gob.pe/3071-02-calculo-del-impuesto) |
| Asignación familiar | 10 % de la RMV (S/ 123 en octubre-diciembre 2026 para quien corresponda). | Requiere acreditar el derecho; las micro y pequeñas empresas REMYPE pueden tener reglas distintas de derechos adquiridos, no aplicar automáticamente a todos. | [El Peruano: efectos de la RMV](https://elperuano.pe/noticia/305879-desde-hoy-rige-la-nueva-rmv-sueldo-minimo-sube-a-s-1230-y-cambia-otros-conceptos-laborales) |

## Revisión obligatoria pendiente

- Comprobar si existen rectificaciones posteriores a cada fuente y la aplicación para REMYPE antes de aprobar parámetros.
- Confirmar la lista **por AFP** y tipo de comisión al devengue de cada mes, incluyendo posibles topes y cambios de modalidad.
- Revisar el tratamiento de horas extra, feriados, licencias, subsidios y asistencia real con un contador, según régimen y jornadas.
- Auditar la retención de quinta mensual contra el procedimiento SUNAT actualizado y no solo contra casos aritméticos genéricos.
- Revisar CTS, gratificaciones, vacaciones, bonificación extraordinaria, liquidación y derechos anteriores a la inscripción REMYPE. No derivar automáticamente sus porcentajes de este documento.
- Verificar obligaciones PLAME/T-Registro y los requisitos de la boleta antes de emitir documentos oficiales.

## Regla de implementación

Las tasas nunca se aprueban automáticamente al instalar una migración. El Sprint 3 debe bloquear cálculos con valores no aprobados, fuera de vigencia, ambiguos o sin fuente; y los resultados deben seguir etiquetados como *simulación no oficial* hasta pasar las validaciones legales y contables.

**No sustituye asesoría contable ni una validación normativa formal.**

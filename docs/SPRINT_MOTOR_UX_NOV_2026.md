# Sprint de integración del motor y frontend sencillo — 29/11/2026

## Objetivo de esta entrega
Revisar el código real de Next.js y Supabase y avanzar los grupos **Motor de cálculos laborales** y **Frontend: facilidad de uso**. Los diez temas del motor tenían calculadoras educativas parciales; se refuerzan la comprobación de datos y la experiencia para un usuario sin formación contable. **No se declara que el motor legal esté completo ni se autoriza a emitir nóminas reales.**

## Auditoría del código existente
- `/dashboard` tenía tres accesos pero no un recorrido guiado completo.
- `/demo/planillas` permitía generar simulaciones de demostración sin un reconocimiento explícito de sus límites; las RPC heredadas siguen separadas del motor laboral integral.
- `/demo/trabajadores` mostraba un formulario completo de pensiones para cada persona, cargando visualmente una tabla sencilla.
- `/demo/asistencias` siempre mostraba minutos de tardanza, aun cuando el usuario elegía «asistió».
- `/demo/motor-laboral` mostraba tasas, régimen, calculadora de conceptos y retención quinta todos a la vez.
- El motor de ejemplo permitía que el campo `remype_verificado` se declarase por un formulario sin aprobación; quedó bloqueado con una restricción SQL.
- Las referencias oficiales de RMV 2026 solo cubrían octubre-diciembre. El estimador omitía días proporcionales para microempresa por depender del factor de CTS.

## 1. Motor laboral y controles implementados
### Migración 040
- RPC de solo lectura `brechas_motor_laboral_demo(periodo,trabajador opcional)` identifica **diez temas por trabajador**: régimen, EsSalud, renta quinta, familia, extras/nocturnidad, incidencias, CTS, gratificaciones, vacaciones y cese.
- Requiere sesión autenticada, demo activa y RLS por propietario, y no cambia planillas.
- Devuelve estado, explicación y siguiente paso; `listo_para_pago=false` en todas las salidas, porque las reglas y evidencias aún no están aprobadas.
- `configurar_perfil_laboral_demo` rechaza que un usuario marque REMYPE como `verificado`; `regimen_verificado` continúa en falso.
- Prueba `db/tests/021_brechas_motor_laboral_remype.sql`: seis trabajadores, 60 validaciones, 0 autorizaciones, otra cuenta rechazada, prohibición de autoaprobar REMYPE; ROLLBACK y datos conservados.

### Migración 041
- Versionado de referencias para **enero-setiembre de 2026**: RMV S/1130, EsSalud 9%, asignación familiar 10%, horas extras 25%/35%; desde octubre se conservan los registros existentes, RMV S/1230.
- Se corrige la estimación de **vacaciones proporcionales de microempresa**: 15 días referenciales por año, independientes de la existencia del factor CTS.
- No hay tasa inventada de 2027 ni aprobación legal REMYPE automática.
- Prueba `db/tests/023_vigencias_2026_vacaciones_micro.sql`: vigencias enero/octubre, vacaciones teóricas micro, beneficios no asumidos a cero, fecha de ingreso restaurada y dos planillas históricas conservadas.

### Prueba del resumen sencillo
- `db/tests/022_resumen_sueldo_y_guia.sql`: resultado después de pensiones = sueldo - descuento pensionario para los seis trabajadores.
- Los ajustes hipotéticos se excluyen de la cifra destacada. Los 60 controles continúan sin habilitar pago; ROLLBACK.

## 2. Frontend simplificado
- **`/demo/preparar-planilla`**: asistente de cuatro pantallas con navegación por URL y mes seleccionable: revisar personal, asistencias, comprobar diez temas por trabajador y consultar simulaciones. No crea pagos.
- **`/demo/resumen-sueldo`**: tarjetas simples con bruto, descuento ONP/AFP y resto después de pensiones, excluyendo ajustes hipotéticos. Nunca indica que ese resultado sea neto definitivo.
- **`/ayuda`**: glosario desplegable de conceptos laborales, con enlaces desde dashboard y pantallas principales.
- `/dashboard`: botón destacado «Comenzar guía paso a paso», tercer acceso ahora «Resumen de sueldos» y acceso al historial completo dentro de avanzado.
- `/demo/trabajadores`: «Mi personal» con instrucciones sencillas; formulario ONP/AFP desplegable por persona para evitar saturación.
- `/demo/asistencias`: formulario interactivo con seis eventos en lenguaje cotidiano y campo de minutos únicamente para tardanzas; herramientas de revisión en menú avanzado, fecha sugerida según hora de Lima.
- `/demo/planillas`: enlace a guía y resumen, simulación avanzada de pensiones plegable, confirmación obligatoria de que no es una planilla oficial antes de guardar un registro demo.
- `/demo/motor-laboral`: tasas y configuración de régimen plegables, calculadora de conceptos y quinta en secciones opcionales; formulario REMYPE sin posibilidad de autoacreditarlo, meses enero-diciembre de 2026.

## 3. Seguridad y alcance verificables
- RLS y EXECUTE restringido para las nuevas funciones.
- No se han modificado sueldos, trabajadoras/es, fechas reales, incidencias, tasas AFP/ONP aprobadas ni planillas históricas.
- Las pruebas SQL se ejecutaron con `BEGIN...` y `ROLLBACK`.
- La interfaz nueva compila mediante el pipeline GitHub Actions; el flujo visual y accesibilidad deben comprobarse en un navegador con sesiones reales.

## 4. Lo que NO está completado todavía
1. **Régimen laboral real:** falta evidencia documental, inscripción REMYPE confirmada, contratos, transiciones y firma de un revisor legal autorizado.
2. **EsSalud:** falta certificar la base afectable, seguro SIS/EPS y excepciones de cada trabajador.
3. **Quinta categoría:** falta historial verificado de ingresos, pagos y retenciones para obtener retenciones mensuales declarables.
4. **Horas extra/nocturnidad/feriados:** jornadas reales, horarios y condiciones de cada trabajador.
5. **Inasistencias/licencias:** aprobación de incidencias y reglas de descuentos legalmente justificadas.
6. **CTS, gratificaciones y vacaciones:** cálculo de días exactos, bases, derechos adquiridos y pagos anteriores por régimen.
7. **Cese y liquidación:** causal, fechas, indemnizaciones y conceptos truncos de cada trabajador.
8. **Motor de nómina integral:** conciliar todos los componentes y resolver la emisión legal en un servicio distinto de la demostración.
9. **Frontend:** comprobar el recorrido con una persona sin experiencia, teclado, móvil y lectores de pantalla, y optimizar según su feedback.
10. **Seguridad y publicación:** auditar funciones históricas de generación, funciones privilegiadas, autenticación, archivos y copias de seguridad antes de cualquier producción.

## Fuentes oficiales examinadas
- SUNAT EsSalud base remunerativa: https://orientacion.sunat.gob.pe/05-base-imponible-y-conceptos-afectos-aporte-essalud
- SUNAT retenciones quinta: https://personas.sunat.gob.pe/trabajador-dependiente/como-me-deben-hacer-retencion-impuesto
- MTPE RMV desde enero 2025: https://www.gob.pe/institucion/mtpe/normas-legales/6335262-006-2024-tr
- SUNAT RMV desde octubre 2026: https://orientacion.sunat.gob.pe/6577-04-aportaciones-a-essalud-y-onp-trabajadores-del-hogar
- MEF UIT 2026: https://www.gob.pe/institucion/mef/noticias/1314665-mef-establece-en-s-5500-el-valor-de-la-uit-para-el-ano-2026
- SUNAFIL MYPE: https://www.gob.pe/institucion/sunafil/noticias/1159072-trabajas-en-una-mype-conoce-
- SUNAFIL CTS micro/pequeña: https://www.gob.pe/institucion/sunafil/noticias/1389500-pequenas-empresas-que-no-esten-inscritas-en-el-remype-tienen-que-pagar-cts-completa

## Para ver los cambios
Desde la carpeta `frontend`:
```powershell
cd ..
git status
git pull origin feature/motor-pensionario-versionado
cd frontend
npm run dev
```
Si hay cambios locales, revísalos antes del pull. Luego abre `http://localhost:3000/dashboard` y entra en **Comenzar la guía paso a paso**.

Los cambios se mantienen en la rama `feature/motor-pensionario-versionado` y el PR #2 en borrador; no se fusiona `main`.

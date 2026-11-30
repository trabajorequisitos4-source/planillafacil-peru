# Estado del proyecto PlanillaFácil Perú — 29 noviembre 2026 (Lima)

> Documento de avance para el proyecto académico de SENATI. El entorno actual es de demostración; **no está certificado para liquidar remuneraciones de empresas reales**.

## 1. Arquitectura
- Frontend: Next.js 16 + TypeScript, autenticación Supabase SSR.
- Base de datos: PostgreSQL en Supabase, permisos RLS por entorno de demostración.
- Repositorio: `trabajorequisitos4-source/planillafacil-peru`.
- Rama de trabajo: `feature/motor-pensionario-versionado`, Pull Request #2 en borrador.
- No fusionar con `main` ni usar como planilla oficial sin auditoría contable/legal y pruebas funcionales.

## 2. Componentes disponibles
| Módulo | Alcance actual | Producción |
| --- | --- | --- |
| Auth y demo | Sesiones, dueño de demo, RLS por propietario | Pendiente auditoría |
| Trabajadores | Seis empleados ficticios, atributos y pensiones | No validado |
| Pensiones | ONP/AFP versionadas; noviembre 2026 con parámetros aprobados en prototipo | Solo simulación |
| Planillas previas | Dos registros históricos conservados | No alterar |
| Asistencias | Incidencias, revisión separada, horarios con vigencia, calendario mensual | No aplicar descuentos automáticamente |
| Periodos de asistencia | Borrador, revisión, cierre condicionado | No equivale a cierre de nómina |
| Documentos | Bucket privado, evidencia por incidencia, enlaces temporales y auditoría de emisión | Falta prueba binaria y antivirus |
| Conceptos de simulación | Ajustes hipotéticos, desglose, capturas e historial CSV | No son conceptos legales |
| Matriz legal | Cinco conceptos por seis bases: ONP, AFP, EsSalud, quinta categoría, CTS, gratificaciones | 0 de 30 clasificaciones habilitadas |
| Revisión normativa | Evidencias, invitaciones por consentimiento, revisión independiente y auditoría | No aprueba bases legales |
| Cobertura normativa | 30 combinaciones del mes con estados documentales | Solo orientativo |
| Diagnóstico | Comprobaciones de pensiones, trabajadores y reglas no verificadas | Bloquea en informe |
| **Control integral de calidad** | **Diez controles mensuales, CSV, capturas e historial** | No emite nómina |

## 3. Avance reciente de calidad
- `db/changes/030_control_calidad_mensual.sql`: diagnóstico de 10 controles.
- `db/changes/031_capturas_control_calidad.sql`: capturas inmutables, autor, hora, JSON y huella SHA-256.
- `db/changes/032_control_calidad_fecha_lima.sql`: divide registros vencidos y días programados futuros según la fecha de Lima.
- `db/tests/017_control_calidad_y_capturas.sql`: prueba RLS, otros usuarios, bloqueo de emisión legal, capturas y reglas de fecha. `ROLLBACK` garantiza que no queden datos ficticios.
- UI `/demo/control-calidad` y `/demo/historial-control-calidad`.
- Exportaciones autenticadas `/demo/control-calidad/exportar?periodo=YYYY-MM` y `/demo/historial-control-calidad/exportar/[id]`.

### Datos comprobados al 29 de noviembre de 2026, hora de Lima
- **Trabajadores ficticios:** 6
- **Planillas históricas conservadas:** 2
- **Noviembre:** 111 días con jornada programada y sin registro hasta la fecha; 6 días programados futuros. *El informe previo indicaba 117, porque sumaba el mes completo*.
- **Noviembre:** 7 incidencias todavía pendientes de revisión.
- **Noviembre:** 1 ajuste de simulación activo que ya existía. No se modificó.
- **Diciembre:** 138 días programados futuros que NO están vencidos, y sin tasas pensionarias aprobadas.
- **Emisión integral de planilla:** BLOQUEADA por diseño en el diagnóstico.

## 4. Segregación y seguridad
- El propietario no puede aprobar sus incidencias o evidencias presentadas; utiliza revisor independiente invitado y con consentimiento.
- Los revisores solo ven expedientes mínimos para su tarea; no se les conceden planillas de terceros.
- Historial inmutable operativamente con triggers; un administrador con capacidad de modificar DDL puede alterar esos mecanismos.
- CSV solo autenticado, controlado por RLS y `Cache-Control: no-store`; protege texto frente a inyección de fórmulas.
- Se ejecutaron pruebas SQL reversibles sobre las reglas y el aislamiento. Los datos históricos no cambiaron.

## 5. Riesgos abiertos, prioridad alta
1. **Funciones antiguas de generación de planillas (`generar_planilla_demo` y `generar_planilla_demo_con_pension`)** tienen ejecución para `authenticated`. La comprobación de calidad de esta fase NO impide sus llamadas. Auditar y limitar según el flujo educativo/real antes de ofrecer el producto.
2. No existe motor legal integral verificado: bases afectas, EsSalud, IR quinta, CTS, gratificaciones, vacaciones, otros descuentos permitidos. Una simulación pensionaria correcta no demuestra una planilla completa.
3. Supabase Advisors reporta advertencias de varias funciones `SECURITY DEFINER` invocables por authenticated, extensión `btree_gist` en public y otras configuraciones heredadas. Evaluar caso por caso, no revocar sin analizar dependencias.
4. Faltan pruebas end-to-end desde navegador con propietario y revisor, incluida carga/descarga de archivos y CSV.
5. Faltan análisis antivirus de adjuntos, retención y privacidad de documentación laboral.
6. Las capturas guardadas incluyen huella técnica, NO una firma digital certificada.

## 6. Próximos hitos sugeridos
- P0: auditar y proteger endpoints heredados de emisión de planillas, con regresión de flujos educativos.
- P0: pruebas de navegación completas y controles por rol usando datos ficticios.
- P1: clasificación normativa validada por régimen laboral y fuentes verificables; aprobación humana independiente.
- P1: desarrollar motores separados de EsSalud y renta quinta con casos calculados por un contador.
- P2: CTS, gratificaciones, ausencias y reglas extraordinarias, siempre con vigencias y pruebas.
- P2: boletas PDF y exportación a procesos empresariales solo después de alcanzar cumplimiento y aprobación.

## 7. Actualización local
Desde la carpeta `frontend`, detener `npm run dev` con Ctrl+C y ejecutar:

```powershell
cd ..
git status
git pull origin feature/motor-pensionario-versionado
cd frontend
npm run dev
```

Si `git status` muestra modificaciones locales, revisarlas antes de hacer `git pull`.

## 8. Criterio de finalización
- SQL de regresión pasado sin modificar históricos.
- `npm ci`, `npm run lint`, `npm run build` en GitHub Actions sobre el último commit.
- Revisión de permisos Supabase antes de publicar.
- Prueba manual de pantallas y descargas pendiente.

**Conclusión:** la base educativa y los controles internos han madurado. Esto **no equivale a cumplir todavía la normativa laboral peruana para emisión de pagos reales**.

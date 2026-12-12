# Validación normativa e identidad — 12/12/2026
## Alcance
Piloto, no certificación contable. PR previa #34 aprobada por CI. La escala de quinta se carga de versiones aprobadas por ejercicio completo; si falta un dato o una ley cambia durante el año, el cálculo queda bloqueado hasta revisar reglas de transición. El simulador puro conserva una escala de referencia. El régimen, la asistencia y los beneficios aún requieren integración de fuentes auditadas. No modificar nóminas históricas ni aplicar propuestas en producción.
## Fuentes verificadas
- UIT 2026 S/ 5500: https://www.gob.pe/institucion/mef/noticias/1314665-mef-establece-en-s-5500-el-valor-de-la-uit-para-el-ano-2026
- Quinta: https://personas.sunat.gob.pe/trabajador-dependiente/como-me-deben-hacer-retencion-impuesto y https://personas.sunat.gob.pe/trabajador-dependiente/declaracion-pago
- AFP diciembre: https://www.sbs.gob.pe/app/spp/empleadores/comisiones_spp/paginas/comision_prima.aspx
- ONP y EsSalud: https://orientacion.sunat.gob.pe/08-tasa-y-calculo-del-aporte-al-snp-onp y https://orientacion.sunat.gob.pe/07-tasa-y-calculo-del-aporte-al-essalud
- Asignación: https://www.gob.pe/institucion/mtpe/normas-legales/3958837-003-2023-tr
- RMV S/ 1230 desde 01/10/2026: DS 015-2026-TR, contraste https://www.ey.com/es_pe/technical/tax-alert/aumento-rmv-implicancias-planillas-beneficios-aportes; cotejar texto oficial antes de aprobación.
- MYPE: https://www.gob.pe/institucion/sunafil/noticias/1159072-trabajas-en-una-mype-conoce- ; verificar reglamento y vigencia Ley 32353 y transiciones.
## Identidad y empresas
Validar sintaxis no equivale a existencia. Hoy se preserva estado empresarial pendiente. El rol DUENO es interno y no acredita representación legal. No aprobar por declaración propia. SUNAT: https://www.gob.pe/565-consulta-de-ruc/565-consultar-el-estado-del-ruc y padrón oficial https://www.sunat.gob.pe/descargaPRR/mrc137_padron_reducido.html. En futuro importar padrón con fecha de descarga, hash, actualizaciones y controles de acceso; distinguir no encontrado de indisponible, ACTIVO/HABIDO, y comprobar REMYPE por separado. Verificar poder/representación por ficha RUC y SUNARP cuando corresponda. RENIEC: https://www.gob.pe/13549 requiere convenio y pruebas técnicas. No hay acceso autorizado configurado, no usar servicios no autorizados ni afirmar identidad confirmada. DNI existente no demuestra que el usuario sea titular; implementar prueba de posesión/identidad y revisión de representante.
## Protección de datos
Ley 29733 y DS 016-2024-JUS: https://www.gob.pe/institucion/anpd/normas-legales/6554453-16-2024-jus. Base jurídica y aviso de privacidad, minimización, acceso por rol, trazabilidad, retención y derechos ARCO. Evitar almacenar respuestas RENIEC completas; credenciales en servidor. No enviar DNI a URL o logs.
## Pendientes críticos
Integración real de verificación, impedir apropiación de RUC por primer registrante con flujo de reclamación y revisión independiente; verificación del titular de cuenta; validación de asistencia, feriados, licencias, EPS/SIS, CTS/grati/vacaciones/cese con bases históricas; parametrizar factores de liquidación, calendario tributario y reglas de transición; asientos contables y conciliación PLAME; pruebas con contador y ambiente aislado. No habilitar producción.

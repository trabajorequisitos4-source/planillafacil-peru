# Laboratorio para revisión contable
Acceso público deliberado, sin PII ni persistencia, no habilita el piloto empresarial. Ruta /laboratorio-contable. El contador puede contrastar casos anonimizados, guardar CSV/JSON (entrada, parámetros y resultado), descargar boleta marcada NO OFICIAL y calcular beneficios y liquidación con bases manuales. El asiento mensual usa referencias PCGE 621, 627, 4031, 4032, 407, 40173, 411. No es un libro diario ni exportación PLAME. Otros descuentos y SIS se dejan por clasificar.
## Prueba mínima
Diciembre 2026, pequeña REMYPE, sueldo 1800, ONP 13%, EsSalud 9%, quinta cero: bruto 1800, ONP 234, neto 1566, salud 162, costo 1962. Debe = haber = 1962.
## Límites
Mes completo, jornada ordinaria, remuneraciones afectas, sin EPS ni subsidios; las bases de beneficios y liquidación requieren revisión. No hay aprobación ni cierre oficial. No se guardan datos ni se consulta SUNAT/RENIEC. No confundir esta herramienta con un entorno empresarial persistente. Los casos se pierden al recargar, exportar antes. La RMV subió a 1230 el 1/10/2026 por DS 015-2026-TR; el segundo tramo requiere DS en 2027. No se presupone la UIT futura.
## QA
npm run lint, npm run build y node --experimental-strip-types --test lib/mype/*.test.mjs. Comparar los casos anonimizados contra el cálculo del contador y documentar diferencias antes de liberar.

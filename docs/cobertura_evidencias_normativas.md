# Cobertura documental por base laboral

Se añadió `matriz_cobertura_evidencias_demo(p_periodo)`, de solo lectura y `SECURITY INVOKER`. Requiere cuenta propietaria de una demostración activa y un periodo válido. Por cada concepto vigente devuelve seis ámbitos: ONP, AFP, EsSalud, renta de quinta categoría, CTS y gratificaciones.

Para noviembre 2026 existen cinco conceptos de referencia por seis ámbitos, **30 combinaciones**. Cada casilla acumula expedientes pendientes, examinados, observados y descartados. `tiene_evidencia_revisada` indica únicamente que alguna fuente fue examinada; `habilitado_para_calculo` siempre es `false`.

Interfaz `/demo/cobertura-normativa` con matriz, resumen y enlace a la gestión de evidencias. La matriz no es un semáforo de cumplimiento normativo ni puede habilitar nómina integral.

Seguridad: sin `EXECUTE` para anon, sin escritura de tablas por clientes, aislada por `auth.uid()`, con validación del periodo y del dueño. Prueba en `db/tests/016_cobertura_normativa.sql` con otro usuario autenticado y `ROLLBACK`. Las dos planillas existentes permanecen intactas.

Antes de cálculo legal: análisis del régimen, vigencias de normas específicas, clasificación autorizada por abogados/contadores, pruebas de cálculos y revisión de los efectos de cada concepto según cada base.

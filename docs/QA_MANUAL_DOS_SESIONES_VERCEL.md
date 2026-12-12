# PlanillaFácil Perú — Comprobación manual del aislamiento de cuentas

**Estado:** pruebas SQL aprobadas; pendiente prueba con dos sesiones reales desde navegador.
No usar remuneraciones reales. La aplicación sigue en modo demostración.

## Preparación
- Necesitas acceso legítimo a dos cuentas de prueba ya existentes. No compartas contraseñas ni claves.
- Utiliza dos perfiles/navegadores independientes: Chrome normal y Edge (o un perfil de Chrome diferente). Dos pestañas del mismo perfil comparten cookies y no sirven como dos sesiones independientes.
- Abre https://planillafacil-peru.vercel.app en ambos. Si Vercel exige protección, autoriza el acceso a cada navegador con tu propia cuenta.
- Las cuentas QA previstas son: entorno A (6 trabajadores), entorno B (8 trabajadores). No copiar correos, datos personales ni tokens en el informe.

## Pasos
1. En navegador A inicia sesión con la primera cuenta de prueba. Ve a /dashboard y a /demo/trabajadores; confirma que los trabajadores y el historial son los suyos, y toma nota del contador (esperado en fixtures: 6).
2. En navegador B inicia sesión con la segunda cuenta de prueba. Ve a las mismas rutas; confirma que aparecen solo los propios (esperado en fixtures: 8).
3. Recarga las dos páginas varias veces. No deben mezclarse ni aparecer trabajadores de la otra sesión.
4. Si el frontend presenta enlaces directos a documentos o planillas de una cuenta, intenta abrirlos en el navegador de la otra **sin copiar tokens ni parámetros secretos**. Debe resultar acceso denegado, no exponer el contenido.
5. Cierra sesión en A; confirma que A vuelve al inicio de sesión y B sigue con su sesión independiente.
6. Si aparece un error, registra: URL de la ruta sin tokens, comportamiento observado, resultado esperado, hora aproximada de Lima y una captura ocultando correos/identificadores.

## Resultado esperado
- A: solo 6 registros de su entorno; B: solo 8 (si no cambian los datos de prueba).
- Cero fuga de datos en lectura o al abrir URLs.
- Cambio de cuenta exige cerrar la sesión actual en un mismo perfil.
- La interfaz no ofrece pagar remuneraciones reales.

## Límites del ensayo
Este ejercicio complementa las pruebas SQL pero NO certifica todas las RPC ni enlaces firmados de Storage. La revisión completa requiere peticiones HTTP con autenticación real, permisos de archivos, y pruebas de error/manejo de expiración de enlaces.

## Detente si
- Una cuenta puede ver registros o documentos de la otra.
- Una ruta permite realizar un pago o presentar una declaración oficial.
- Aparece un error que revela claves, JWTs o datos de otros usuarios.

## Acceso a la configuración, solo si falta el segundo usuario de prueba
Supabase → Authentication → Users, revisar las cuentas de prueba existentes. No borrar ni recrear una cuenta ajena. Si no conoces legítimamente la contraseña de B, necesitarás la ayuda de su propietario o una nueva cuenta de pruebas creada y confirmada por ti. No usar service_role ni enviar credenciales por chat.

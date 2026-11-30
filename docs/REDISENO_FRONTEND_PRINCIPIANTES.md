# Simplificación del frontend para personas sin experiencia

## Problema identificado
El dashboard anterior priorizaba correo, rol, empresa y datos de la cuenta; la pantalla de Planillas exhibía una larga secuencia de herramientas técnicas antes de las tareas principales. Un usuario nuevo no sabía por dónde empezar.

## Primer rediseño aplicado
- `/dashboard` empieza con una pregunta clara: **«¿Qué deseas hacer hoy?»**.
- Solo tres rutas destacadas: **Mi personal**, **Asistencias** y **Mis planillas**, con números y explicaciones sencillas.
- Herramientas como ONP/AFP, motor laboral, auditorías y control de calidad pasan a un apartado `<details>` **Herramientas avanzadas y configuración** cerrado por defecto, sin eliminar funciones.
- La activación y vencimiento de la prueba demo se mantienen a la vista; detalles de correo, rol, empresa y tasas administrativas se conservan en avanzado.
- `/demo/planillas` comienza con una guía en tres pasos (revisar personal, preparar simulación, ver resultados). La larga colección de enlaces a módulos experimentales queda bajo **Más herramientas de planillas**, cerrado por defecto.
- Se conservan la generación de demostraciones y las planillas históricas sin cambiar su lógica.
- `/app/layout.tsx` se localiza al español y utiliza título y descripción reales del producto.

## Objetivos UX siguientes
1. Realizar prueba de uso con una persona sin formación contable, medir si puede encontrar trabajadores, asistencias y planillas sin ayuda.
2. Convertir formularios extensos de trabajador y régimen en asistentes de pasos cortos, con explicación contextual y mensajes de validación específicos.
3. Diseño visual consistente y navegación persistente con encabezado, botón volver, rastro de navegación y responsive móvil.
4. Presentar conceptos ONP/AFP en términos cotidianos; incluir explicación opcional.
5. Evitar acciones de generación de planillas sin un resumen o confirmación del resultado que se producirá. Distinguir más visualmente **simulación** de nómina oficial.
6. Realizar revisión de accesibilidad WCAG, navegación por teclado, contraste, lector de pantalla y pruebas reales de rutas.
7. Mantener accesos de administración fuera de los recorridos básicos.

**No se considera frontend terminado ni probado en navegador**, aunque las modificaciones del código compilen. No se cambia la base de datos, Auth, RLS ni las planillas existentes.

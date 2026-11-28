# Brechas pendientes de Placa Segura

**Revisión:** 28 de noviembre de 2026  
**Base:** estado actual del frontend y backend, contrastado con `01-contexto-del-problema.md` y `02-infraestructura.md` compartidos por el equipo.

Este documento resume lo que falta para completar el MVP y separa las capacidades que los documentos dejan para fases posteriores. Una función que existe en el API, pero no tiene una pantalla operativa, se considera pendiente de cara al usuario.

## Estado que ya existe

- El backend Laravel registra ingresos y salidas, clasifica los formatos de placa configurados, valida confianza y cupo, calcula cobros por franja y conserva un cobro único por placa, sede y día operativo.
- Hay API para confirmar lecturas manuales, registrar pagos en efectivo de forma idempotente, consultar y anular cobros, y crear/actualizar tarifas.
- El dashboard consulta datos reales y presenta ocupación, movimientos, cobros, lecturas de baja confianza y comparativo de sedes.
- La pantalla de entrada envía lecturas al backend y presenta la decisión de barrera y el cobro resultante.
- Existe integración de Tesseract.js con la webcam y recursos OCR locales. Sin embargo, el equipo reportó que el OCR sigue sin funcionar en su entorno; por tanto, la lectura automática todavía no debe considerarse operativa.

## Pendiente para completar el MVP

### Prioridad 0: hacer operativa y verificable la lectura de placa

- Resolver el fallo que impide iniciar o utilizar el OCR en el entorno del equipo.
- Confirmar que una placa centrada en la guía se lee, se normaliza como placa colombiana y llena placa y confianza en el formulario.
- Manejar lecturas inválidas, confianza baja y cámara no disponible con mensajes claros y permitir reintentar o digitar la placa.
- Verificar la lectura con placas de carro y moto, distintas condiciones de luz y caracteres confundibles (`0/O`, `1/I`, `8/B`, `5/S`, `2/Z`).

La lectura OCR genérica de texto no equivale a un detector LPR entrenado. El flujo actual analiza una región fija del video, así que también debe quedar clara la alineación necesaria para usarlo.

### Prioridad 1: completar las pantallas de operación

- **Carril de salida:** crear la pantalla y conectarla al endpoint de salida. Debe mostrar si la barrera abre o se mantiene cerrada y explicar el motivo (cobro pendiente, pase vigente, sin cobro o lectura manual).
- **Caja / pagos:** permitir buscar el cobro por placa, ver su valor y estado, registrar el pago en efectivo y mostrar hasta cuándo es válido el pase. El endpoint de pago ya existe.
- **Eventos y cobros:** crear la consulta visual con filtros por placa, fecha y estado. El API permite consultar cobros; falta la pantalla y una consulta de eventos apropiada para esos filtros.
- **Administración de tarifas:** crear, listar y editar tarifas por sede, tipo de vehículo y franja. Mostrar errores de configuración, incluida la regla `tarifa nocturna < tarifa diurna`. El API de tarifas ya existe.
- **Administración de cupos:** permitir consultar y modificar cupos por sede y tipo de vehículo. El dashboard muestra ocupación, pero no existe un flujo de administración de cupos en la interfaz ni un endpoint dedicado para cambiarlos.
- **Franjas y configuración:** permitir consultar y ajustar horarios diurno/nocturno y valores operativos configurables. La base de datos tiene tablas para franjas y configuración, pero no hay flujo administrativo API/UI para cambiarlas.
- **Usuarios:** crear la administración de usuarios, roles y estado activo. Actualmente solo hay una consulta de operadores activos para validar lecturas manuales.

La barra lateral ya muestra estas opciones, pero salida, cupos, pagos, tarifas, eventos/cobros, usuarios y configuración están deshabilitadas. Enrutamiento del frontend actual: login, dashboard y entrada.

### Prioridad 1: corregir reglas y consistencia de datos

- **Unificar la escala de confianza.** El API y el dominio manejan confianza entre `0` y `1`; la migración comenta una escala de `0` a `100`, y el dashboard usa un umbral predeterminado `70` mientras la validación de acceso usa `0.8`. Esto puede mostrar porcentajes incorrectos y clasificar mal las lecturas de baja confianza. Definir una escala única y aplicarla en API, base de datos, configuración y dashboard.
- **Antipassback.** Agregar la validación de placa que ya figura dentro antes de aceptar otro ingreso y mostrar la alerta para que el operador decida. La cadena actual valida confianza, cupo y pase, pero no este caso.
- **Estadías que cruzan el día operativo (S-05).** Crear el cobro del nuevo día para un vehículo que sigue dentro cuando llega las 06:00. Hoy el cobro se crea al procesar un ingreso; no se encontró un proceso programado para esa renovación.
- **Vencimiento de cobros/pases.** El modelo contempla estado `vencido` y se calcula `pase_hasta`, pero no se encontró un proceso que marque los cobros vencidos al terminar el día operativo.
- **Anulación con motivo.** El endpoint permite anular cobros pendientes, pero no exige motivo, aunque el contexto del problema lo requiere.
- **Datos iniciales reproducibles.** Preparar un seeder válido para sedes, carriles, tipos de vehículo, franjas, tarifas, cupos, configuración y operadores. El `DatabaseSeeder` actual intenta crear un usuario con campos que no corresponden al modelo `usuarios`, así que el arranque desde una base vacía no queda listo para operar.

### Prioridad 2: seguridad, auditoría y continuidad

- **Autenticación y autorización reales:** conectar el login al backend y proteger API y pantallas por rol. Hoy el login usa un servicio simulado y las rutas API no aplican middleware de autenticación. Esto se dejó aplazado por decisión del equipo.
- **Auditoría:** registrar quién cambió tarifas, anuló cobros, validó lecturas o abrió manualmente una barrera, con fecha y motivo cuando aplique. Los eventos manuales sí almacenan el usuario; no hay una auditoría general para las demás acciones.
- **Modo sin internet:** implementar el gateway local, caché de tarifas/pases/cupos y cola de eventos con sincronización posterior. No se encontró ese componente en el proyecto actual.
- **Apertura manual de contingencia:** proporcionar el flujo de operador para fallas de cámara o gateway y guardar la acción en auditoría.

## Aspectos del contexto que conviene decidir o completar

- **Evidencia fotográfica y retención:** el contexto pide conservar fotos para atender reclamos y definir una política de retención. El evento actual no guarda foto ni URL de evidencia.
- **Formatos especiales:** el clasificador actual cubre los patrones configurados para carro y moto. El flujo manual debe poder atender placas antiguas, provisionales o extranjeras que no coincidan con esos patrones.
- **Discrepancia tipo/imagen:** el contexto recomienda contrastar formato de placa con tipo de vehículo visto en imagen y alertar diferencias. No se encontró clasificación visual del vehículo.
- **Seguridad de datos:** definir TLS, retención y acceso a fotos/placas, y mostrar el aviso de privacidad requerido en el punto de entrada.

## Fases posteriores, fuera del MVP inicial

El documento de infraestructura presenta estas capacidades como evolución posterior; no son bloqueantes para cerrar el MVP de una sede y pago en efectivo:

- **Fase 2:** pasarela para tarjeta/PSE/Nequi, kiosco y facturación electrónica.
- **Fase 3:** separación de servicios, bus de eventos, Redis, réplicas de lectura y autoescalado para múltiples sedes/carga.
- **Fase 4:** mensualidades, convenios, analítica ampliada y aplicación del conductor.

La cámara LPR física y la barrera física tampoco son necesarias para el MVP descrito en el enunciado de entrega: se admite webcam/simulador y barrera visual. Lo que sí debe quedar funcionando es la lectura simulada o automática y la decisión visible del carril.

## Orden sugerido de trabajo

1. Resolver el inicio del OCR y comprobar la lectura desde la webcam; dejar disponible la digitación manual.
2. Completar salida y caja usando los endpoints ya existentes.
3. Implementar cupos, tarifas, franjas y consultas de eventos/cobros en el portal.
4. Corregir escala de confianza, antipassback, renovación/vencimiento por día operativo y motivo de anulación.
5. Preparar datos iniciales reproducibles y validar el flujo completo desde base vacía.
6. Implementar autenticación, auditoría, fotos y operación sin conexión según prioridad del equipo.

## Nota sobre la revisión

La revisión se hizo sobre el estado local disponible el 28 de noviembre de 2026. En ese momento la rama activa era `develop` y había cambios locales sin commit; verificar la rama antes de integrar o publicar estos cambios.

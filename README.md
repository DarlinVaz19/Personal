# Personal

## Mi cielo (`docs/`)

App privada para el celular (PWA) con estilo de cielo, nubes, estrellas y jets ✈.
Funciona sin internet y **todos los datos viven solo en el teléfono** (localStorage); nada se sube a ningún servidor.

Se abre en `https://darlinvaz19.github.io/Personal/` y se instala desde Safari con *Compartir → Agregar a pantalla de inicio*.

### Secciones

| Sección | Qué hace |
|---|---|
| **Hoy** | Check-in de un minuto que se abre solo al empezar la mañana, tarde o noche: sincroniza sueño y calendario de un toque (lee lo que copió tu atajo), muestra tu día y lo que sigue, pagos y renovaciones próximos, hábitos para palomear, cómo te sientes y "lo mejor de hoy". Tiene **Anotar rápido** ("320 sushi nu", "comprar croquetas", "dentista 5pm", "idea: …") arma recordatorios para el Calendario del iPhone (.ics) y los domingos muestra **Tu semana**. En Inicio puedes ocultar las secciones que no uses. |
| **Inicio** | Pase de abordar del día y los iconos de cada sección (se reordenan manteniendo presionado o con "Ordenar iconos"). La lista **Hoy** (fechas cercanas, cuidados de gatos, hábitos, compras, deudas) se puede activar en Ajustes. |
| **Finanzas** | Gastos con tarjeta (Débito/Crédito Banamex, Débito Nu, Efectivo), préstamos y deudas en ambos sentidos ("Me prestaron", "Presté dinero", "Pagué por alguien"…) agrupadas por persona con su detalle, y un **pase de abordar** en imagen para mandarle a cada quien lo que debe; ingresos. Movimientos como pase de abordar y resumen como bitácora de vuelo. |
| **Vision board** | Post-its y fotos estilo polaroid que se arrastran y giran libremente; etiquetas, favoritas, "¡Hecho!"; si una nota tiene fecha aparece en Countdown. |
| **Gatos** | Pasaporte felino por gato, salud y veterinario (con próxima fecha), peso con gráfica y compras (se pueden registrar también en Finanzas). |
| **Hábitos** | Marca tus hábitos del día, rachas, semana a la vista y pista de despegue. |
| **Mi día** | Ánimo de cielo, emociones y actividades (selección múltiple), energía, gratitud, lo mejor del día, pregunta del día y notas; se guarda solo. Muestra racha, lo que te hace bien, emociones del mes, un recuerdo y el calendario. |
| **Compras** | Lista por categorías (súper, farmacia, casa, ropa, regalos, gatos, belleza), agregado rápido, total estimado y paso a Finanzas. |
| **Sueño** | Horas, fases (profundo, núcleo, REM), siestas, calificación 0–100 (duración, eficiencia, profundo, REM, constancia), consejos personalizados y datos curiosos; semana con meta. Se registra a mano o se importa del Apple Watch con un atajo de iOS que copia las muestras de *Análisis del sueño* (instrucciones dentro de la app). Incluye **deuda de sueño** de las últimas 2 semanas con plan para pagarla y hora sugerida para dormir, y **lo que mueve tu sueño**: cómo se relaciona con tu ánimo (Mi día), tus hábitos y la cafeína de Bebidas. |
| **Agenda** | Vista **Día** (línea de tiempo) y vista **Semana** estilo bullet journal. Tu día en línea de tiempo: eventos de tu calendario del iPhone (incluido Google Calendar) importados con un atajo, pendientes propios, Countdown y cuidados de los gatos; tiempo libre entre eventos y "Cómo llegar" en Mapas. |
| **Second brain** | Separado en **Personal** y **Trabajo**. Pagos recurrentes (renta, servicios, suscripciones, contador…) con total al mes; al marcarlos pagados se registran en Finanzas con su tarjeta. Fichas de documentos de casa, autos, mantenimientos, garantías, renovaciones, seguros, identificaciones, salud, gatos y facturas, con enlaces a sus carpetas y archivos en Google Drive. Los vencimientos aparecen en Countdown y Agenda; los mantenimientos que se repiten se marcan como hechos y calculan el siguiente. Las carpetas de Drive se conectan con un código que se guarda solo en el teléfono. |
| **Bebidas** | Azúcar y cafeína del día: refreshers y bebidas de Starbucks por tamaño, café, Red Bull, refrescos, jugos, limonadas y aguas frescas, o tus propias bebidas. Te dice a qué hora tomar café según tu sueño (desde ~1 h después de despertar hasta 8 h antes de dormir), cuánta cafeína te quedaría a la hora de dormir y tu semana de azúcar. **¿Qué tomo ahora?** recomienda bebida y tamaño (también en Hoy) según la cafeína que ya llevas, tu hora de dormir y tu azúcar del día. Puede registrar el gasto en Finanzas. Valores aproximados y editables. |
| **Gym** | Plan "Equipo Sudor" (días A pierna, B torso y C glúteo y core en rotación lunes, miércoles y viernes; 26 sesiones en 9 semanas; nivel Base, máquinas que cuidan la espalda), con calentamiento, vuelta a la calma, meta por ejercicio (series, rango y "te sobran 3") y doble progresión. Rutinas propias con lo de la vez pasada ya escrito y sugerencia para progresar; marcas ✓ cada serie. Récords, progreso por ejercicio, meta de días por semana, peso, calorías y proteína. Trae pasos, calorías activas, minutos de ejercicio, peso y comida de la app Salud con el mismo atajo ("Pegar de mis atajos"). |
| **Arreglarme** | Calcula hacia atrás desde la hora del evento a qué hora empezar a arreglarte y a qué hora salir, según el tipo de lugar, la vestimenta, lo que necesitas (ducha, cabello, maquillaje, planchar…) y el trayecto (km o minutos de Mapas, con hora pico). Tus tiempos son ajustables y el plan aparece en la Agenda. |
| **Countdown** | Cumpleaños, aniversarios, eventos y notas del vision board con cuenta regresiva; cumpleaños de los gatos automáticos; agrega el regalo a la lista de compras. |
| **Tu mes** | Resumen mensual en tarjetas para deslizar: finanzas, ánimo, sueño, hábitos, ideas, compras y gatos. |
| **Ajustes** (botón arriba en Inicio) | Tema (por defecto **Cuaderno**: bullet journal lavanda con hoja punteada, letra caligráfica, marcatexto y cinta washi; con versión de noche), **candado con PIN**, aviones (solo fondo o también despegues), foto de fondo y respaldo de todo en un solo `.json`. |

### Estructura

```
docs/
  index.html, hub.js, hub.css     pantalla de inicio
  sw.js, manifest.webmanifest     app instalable y sin internet
  shared/                         estilos, iconos, temas, efectos y jets compartidos
  hoy/ finanzas/ ideas/ (Vision board) gatos/ habitos/ diario/ (Mi día) sueno/ compras/ fechas/ (Countdown) agenda/ arreglo/ brain/ (Second brain) bebidas/ gym/ resumen/ ajustes/
```

### Publicar cambios

GitHub Pages publica desde la rama `main`, carpeta `/docs`. Al cambiar archivos, sube la versión de `CACHE` en `docs/sw.js` para que el teléfono descargue la actualización.

Para probar en la computadora: `cd docs && python3 -m http.server 8000` y abre `http://localhost:8000/`.

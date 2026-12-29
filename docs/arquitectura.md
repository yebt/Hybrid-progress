# Arquitectura

Bun, Vue 3, VueFire y Capacitor.

| Carpeta | Responsabilidad |
|---|---|
| `src/core` | Reglas puras: plan, temporizador, avisos, distancia y progresión. Sin Vue ni navegador; aquí apuntan las pruebas. |
| `src/platform` | Contrato del plugin `Workout` y su versión web. |
| `src/data` | Firebase, almacenamiento local y entrenamiento en curso. |
| `src/views`, `src/components` | Interfaz. |
| `android/.../hybridprogress` | Versión nativa del plugin. |

## Temporizador

No cuenta segundos: guarda ventanas de tiempo `{tramo, desde, hasta}` y calcula lo demás. Android puede suspender el JavaScript con la pantalla apagada; al volver, `advance()` recupera cada cambio en su instante exacto.

## Avisos y GPS

`buildCues()` calcula todos los avisos pendientes y los entrega de una vez a `WorkoutService`, un servicio en primer plano que reproduce tonos, voz y vibración, y registra el GPS sin depender del WebView. Pausar, reanudar o saltar reemplaza la lista completa.

En el navegador los mismos avisos usan temporizadores de la página, así que se detienen con la pantalla apagada.

La voz se refuerza 8 dB con `LoudnessEnhancer` y los tonos salen a un 35 % de amplitud, con los agudos atenuados, para que ambos se perciban parejos. `Settings.toneLevel` cambia solo la parte de los tonos.

## Distancia

`cleanTrack()` descarta lecturas con más de 30 m de error, saltos de más de 12 m/s y movimientos menores a 4 m. `distanceBySegment()` reparte cada trozo según el tiempo que cae en cada tramo e ignora los que cruzan una pausa.

## Pasos

El servicio guarda el instante de cada paso con el detector del teléfono o, si no existe, con el contador acumulado. `stepsBySegment()` los reparte por tramo. El navegador no da acceso a este sensor.

## Datos

`useStore()` ofrece la misma interfaz con y sin cuenta. Con cuenta usa Firestore con caché persistente: lo escrito sin conexión queda en cola. Al entrar, lo local se sube y solo se borra del teléfono cuando el servidor confirma.

# Generar e instalar el APK

## Descargar la última versión

<https://github.com/yebt/hybrid-progress/releases/latest/download/hybrid-progress.apk>

El enlace siempre apunta a la versión más reciente. Ábrelo en el teléfono e instala el archivo; Android pedirá permiso para esa fuente. Dentro de la app, *Ajustes → Versión* muestra la instalada y avisa si hay una nueva.

Las versiones nuevas se instalan encima sin perder datos, porque todas se firman con `android/app/debug.keystore`. Esa clave es pública y sirve solo para uso personal; para Google Play hay que crear una privada.

## En tu computador

Necesitas Bun, Node 24, JDK 21 y el SDK de Android.

```bash
bun install
```

```bash
bun run apk
```

El archivo queda en `android/app/build/outputs/apk/debug/app-debug.apk`.

Para desarrollar en el navegador:

```bash
bun run dev
```

## Permisos

| Permiso | Para qué | Sin él |
|---|---|---|
| Ubicación precisa | Distancia y ritmo por tramo | Anotas la distancia a mano |
| Actividad física | Sensor de pasos: cadencia y zancada | No se muestran esos datos |
| Notificaciones | Tramo actual y cuenta con la pantalla bloqueada | Los avisos suenan igual |

Basta con ubicación **Mientras se usa la app**: el servicio arranca con la app abierta y sigue con la pantalla apagada, así que no hace falta *Permitir todo el tiempo*. Los pasos vienen del sensor del teléfono, sin Google Fit ni Health Connect.

Si rechazas un permiso dos veces, Android deja de preguntar y hay que activarlo en los ajustes de la app; *Ajustes → Permisos* lleva directo.

Algunos fabricantes (Xiaomi, Huawei, Samsung) cierran apps en segundo plano. Si los avisos se cortan con la pantalla apagada, pon la batería de la app en *Sin restricciones*.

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

- **Ubicación precisa**: distancia por tramo. Se pide al empezar con GPS.
- **Notificaciones**: muestra el tramo actual y su cuenta regresiva.

Algunos fabricantes (Xiaomi, Huawei, Samsung) cierran apps en segundo plano. Si los avisos se cortan con la pantalla apagada, pon la batería de la app en *Sin restricciones*.

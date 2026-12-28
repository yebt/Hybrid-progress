# Generar e instalar el APK

## Desde GitHub

Cada push ejecuta el workflow **APK**. En *Actions → última ejecución → Artifacts* descarga `hybrid-progress-apk`, descomprímelo y abre `app-debug.apk` en el teléfono. Android pedirá permitir la instalación desde esa fuente.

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

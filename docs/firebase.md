# Conectar Firebase

Sin Firebase la app funciona, pero guarda todo solo en el teléfono. Con Firebase, cada usuario entra con correo y contraseña y su progreso queda en la nube. El plan gratuito (Spark) alcanza.

## En la consola de Firebase

1. **Authentication → Sign-in method**: activa *Correo electrónico/contraseña*.
2. **Firestore Database → Crear base de datos**: modo producción.
3. **Firestore Database → Reglas**: pega el contenido de [`firestore.rules`](../firestore.rules) y publica. Cada usuario solo puede leer y escribir lo suyo.
4. **Configuración del proyecto → Tus apps → Web (`</>`)**: registra una app. No hace falta Hosting ni `google-services.json`.

## En el proyecto

Copia cuatro valores de `firebaseConfig` a [`.env`](../.env):

| Firebase | `.env` |
|---|---|
| `apiKey` | `VITE_FIREBASE_API_KEY` |
| `authDomain` | `VITE_FIREBASE_AUTH_DOMAIN` |
| `projectId` | `VITE_FIREBASE_PROJECT_ID` |
| `appId` | `VITE_FIREBASE_APP_ID` |

Son identificadores públicos que viajan dentro de cualquier app; lo que protege los datos son las reglas. Nunca subas una clave de cuenta de servicio.

Lo que hayas registrado antes de entrar se sube al iniciar sesión.

## Datos

```
users/{uid}/sessions/{id}      entrenamientos (tramos o series)
users/{uid}/checkins/{id}      registro semanal
users/{uid}/config/settings    semana del plan, avisos y rutinas
```

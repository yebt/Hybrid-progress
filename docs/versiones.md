# Versiones y releases

Cada push a la rama principal del repositorio compila el APK, crea el tag y publica un release marcado como *latest*. No hay que hacer nada a mano.

- **Parche** (`0.1.3` → `0.1.4`): automático, a partir del último tag.
- **Menor o mayor** (`0.2.0`, `1.0.0`): cambia `version` en `package.json` y haz push.
- **Otras ramas**: no publican. Dejan el APK en *Actions → Artifacts* con una versión como `0.1.4-dev.abc1234`.
- **Solo documentación**: no compila ni publica.

Las notas del release son los mensajes de los commits desde la versión anterior.

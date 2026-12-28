# Diseño

Se usa en movimiento, a pleno sol y con una mano. Lo que importa debe leerse de un vistazo.

| Eje | Decisión | Motivo |
|---|---|---|
| Color | La pantalla entera toma el color de la fase: azul (caminar), verde (suave), rojo tartán (rápido) | Reconocer el ritmo sin leer |
| Forma | Franja de tramos con altura según intensidad | No depender solo del color |
| Tipografía | Barlow Condensed en cifras y títulos, Barlow en texto | Números enormes en poco ancho |
| Espacio | 12 / 24 / 40 px según cercanía | Agrupar sin tarjetas |
| Acabado | Plano, radios de 4 y 8 px, sin sombras | Contraste al sol |
| Movimiento | Solo el cambio de fase y la respuesta al toque | Sin distracciones |

Los tokens están en `src/style.css`. El verde y el rojo se parecen para algunas personas con daltonismo; por eso toda fase lleva también nombre, altura o tono propio.

Reglas:

- Una acción principal por pantalla, de al menos 52 px; 72 px durante el entrenamiento.
- Terminar exige pausar antes, para evitar toques accidentales.
- Los colores de fase no se usan en botones.

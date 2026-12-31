# SoyVale — Valentina Sobre Ruedas

Juego de Valentina: aventura de patinaje en pixel art estilo portátil (Buenos Aires y Costa del Sol).

## Cómo jugar
- **En el navegador:** abre `game/index.html` (la carpeta `game/fonts` debe estar al lado).
- **En Android:** instala el APK que se arma con el script de abajo.

## Efectos gráficos (v2.0)
El juego se dibuja en pixel art (240x160) y una capa WebGL2 le agrega:
luz direccional del sol según la hora, luces de faroles y pantallas, materiales PBR
(rugosidad / metal / reflejo) con relieve, reflejos planos en agua, pista y pisos,
brillo emisivo (bloom), rayos de luz volumétricos, pasto y partículas por instancias
procedurales, un modelo 3D con esqueleto (Valentina patinando en la portada) y
corrección de color por hora y lugar.
Se cambia en el celular del juego: **✨ Gráficos: Altos / Medios / Clásicos**.
Si el teléfono no soporta WebGL2 se usa el modo clásico automáticamente.

## Armar el APK
```
python3 android/build.py <versionCode> <versionName de 3 caracteres>
# ej.: python3 android/build.py 3 2.0   ->  dist/Valentina_Sobre_Ruedas.apk
```
Usa las piezas ya compiladas de `android/prebuilt` (no hace falta el Android SDK) y firma con
`android/keystore.jks` (se crea si no existe; no se sube al repositorio).

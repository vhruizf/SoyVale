# SoyVale — Misión AMI

Juego de Valentina: un RPG en 2D (vista desde arriba) donde **Vale** y **Nico**, dos trabajadoras/es de una distribuidora eléctrica, andan en camioneta instalando **medidores AMI** en las **subestaciones de distribución (SED)** de los postes de media tensión. Tienen que terminar **antes del 31 de diciembre**.

## Cómo instalarlo

### Android (APK)
Cada `push` a GitHub compila el APK automáticamente (GitHub Actions → *Compilar APK*):

- **Descarga directa:** https://github.com/vhruizf/SoyVale/releases/download/apk-latest/MisionAMI.apk
- O en **Actions** → la última ejecución → artefacto `MisionAMI-apk`.

En el teléfono: descarga el APK, ábrelo y permite *instalar apps de orígenes desconocidos*.

### iPhone / iPad (web app)
El juego se publica con **GitHub Pages** desde la carpeta `docs/` y se instala como app desde Safari:

1. Abre **https://vhruizf.github.io/SoyVale/** en **Safari**.
2. Toca **Compartir** (cuadrado con flecha ⬆︎) → **Agregar a inicio** → **Agregar**.
3. Abre *Misión AMI* desde el icono de la pantalla de inicio: se juega a pantalla completa, en horizontal y también sin internet.

> Activación (una sola vez): en GitHub → **Settings → Pages** → *Build and deployment* → Source **Deploy from a branch** → elige la rama del juego y la carpeta **/docs** → **Save**. A los 1–2 minutos queda en línea.

### Computador
Abre `docs/index.html` en el navegador (o la dirección de GitHub Pages).

## Cómo se juega

| Acción | Táctil | Teclado |
|---|---|---|
| Moverse / conducir | Joystick (lado izquierdo) | Flechas o WASD |
| Acción (hablar, subir/bajar, inspeccionar, instalar) | **A** | Espacio / Enter |
| Menú (a pie) / Freno (en camioneta) | **B** | Esc (menú) · X (freno) |
| Mapa | Botón MAPA | M |
| Bocina | — | H |

1. **Base Operativa:** la Jefa Carmen te da la misión y los reportes de avance.
2. **Bodega:** lleva la camioneta y carga los medidores y TTCC (capacidad: 8 medidores y 6 juegos de TTCC).
3. **SED:** a pie junto al poste presiona A → *Inspeccionar*. Si está todo bien, *Instalar*.
4. **Instalación:** pregunta de seguridad → elegir el medidor → elegir los TTCC → minijuego para apretar las conexiones.
5. **Problemas en terreno:**
   - **Sin acceso** (portón cerrado, perro, cliente que no deja entrar) → hablar con el cliente (puede resultar) o coordinarlo con la Base (1 día).
   - **Poda** → solicitar cuadrilla de poda (2 días).
   - **Poste en mal estado** → solicitar cambio de poste (4 días).
6. **Calendario:** jornada de 08:30 a 18:00. Domingos, el 8 y el 25 de diciembre no se trabaja. La partida se guarda al empezar cada día y desde el menú.
7. **Bencina:** la camioneta gasta combustible; recarga en la bencinera.

## Reglas técnicas del juego (simplificadas)

Corriente en baja tensión: trifásica `I = kVA·1000 / (√3·380 V)`, monofásica `I = kVA·1000 / 220 V`.
Hasta 100 A → medida directa. Sobre 100 A → medidor indirecto + 3 TTCC con la razón inmediatamente superior.

| SED | Corriente BT | Medidor | TTCC |
|---|---|---|---|
| 15 kVA (1F) | 68 A | AMI monofásico directo | — |
| 45 kVA (3F) | 68 A | AMI trifásico directo | — |
| 75 kVA | 114 A | AMI trifásico indirecto | 150/5 A |
| 150 kVA | 228 A | AMI trifásico indirecto | 300/5 A |
| 300 kVA | 456 A | AMI trifásico indirecto | 600/5 A |

Estas reglas son una simplificación para el juego. Se pueden ajustar a la norma real de la empresa en `RULES` al principio de `docs/game.js` (ahí también están los nombres, la cantidad de SED, los tiempos y la capacidad de la camioneta).

## Estructura

```
docs/                      Juego (HTML5 Canvas + JavaScript, sin dependencias) + PWA para iPhone
                           (manifest, service worker, iconos). Lo usan el APK y GitHub Pages.
app/                       App Android: WebView a pantalla completa que carga docs/
.github/workflows/         Compilación automática del APK
```

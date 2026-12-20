# Metas de Pedidos

Aplicativo Android **offline** para controlar metas semanales de pedidos. La interfaz está **completamente en portugués de Brasil**; esta documentación y la explicación para el usuario están en español.

La identidad visual es la del restaurante **Matsuri To Go**: fondo negro, rojo y crema, sol rojo estilizado y la comanda de pedidos como símbolo. El tema es siempre oscuro (no cambia con el ajuste claro/oscuro del teléfono).

- **APK listo para instalar:** `dist\MetasDePedidos.apk` (3,35 MB, firmado, versión 1.0).
- **Paquete:** `com.metasdepedidos.app` · **Nombre visible:** Metas de Pedidos (con la marca «Matsuri To Go» en la cabecera y el splash) · **Android 8.0+** (minSdk 26, targetSdk 37).
- **Tecnología:** HTML/CSS/JS sin frameworks + Capacitor 9.2.0. Sin servidor ni peticiones a internet.

---

## 1. Qué hace la app

- **4 semanas por mes** (pestañas «Sem 1» a «Sem 4»), con pedidos de **lunes a domingo** y total semanal automático.
- **Botones grandes + y −** y campo numérico por día, pensados para usar con el pulgar en el celular.
- **Meta semanal** definida por el usuario: barra de progreso, porcentaje y texto que indica cuántos pedidos **faltan** o cuántos **extras** hay al cumplirla. Al cumplirla, la pestaña muestra un check ✓.
- **Calidad (%)** por semana (acepta coma o punto, hasta 2 decimales, de 0 a 100) con botones de marca manual **✓ = 100 %** y **✗ = 0 %**; el porcentaje se sigue pudiendo escribir a mano y la marca se resalta según el valor actual.
- **Récords:** mejor día y mejor semana, con fecha y contexto (día/semana/mes). Se pueden **definir a mano** desde el campo «Recorde manual» de cada tarjeta (vacío lo borra) y, si un día o una semana los **supera**, se actualizan automáticamente con el nuevo contexto. El valor **se conserva aunque los números bajen después**, es global entre meses y un empate mantiene el registro anterior.
- **Navegación entre meses** (flechas ‹ › y botón «Voltar ao mês atual») para consultar o cargar meses anteriores; los récords son generales.
- **Apagar todos os dados** con diálogo de confirmación (borra pedidos, metas, calidades y récords).
- **Estilo Matsuri To Go (negro y rojo):** tema oscuro fijo con acentos rojos, tarjetas negras, sol rojo de fondo, icono de la app y splash con la misma identidad. Se ve igual con el teléfono en modo claro u oscuro.
- **Datos 100 % locales:** se guardan en el `localStorage` del WebView (clave `metas-de-pedidos:v1`). Se pierden si se desinstala la app o se borran sus datos desde Ajustes de Android.

---

## 2. Instalar el APK en el celular

1. Copiá `dist\MetasDePedidos.apk` al teléfono (cable USB, Google Drive, Telegram, etc.).
2. Abrilo desde el explorador de archivos del teléfono.
3. Si Android lo pide, permití **«Instalar apps desconhecidas»** para la app con la que lo abrís (Archivos, Chrome…).
4. Si Play Protect muestra un aviso por ser una app fuera de Play Store, elegí **«Instalar mesmo assim»**.
5. Abrí **Metas de Pedidos** desde el cajón de aplicaciones.

Por USB con depuración USB activada:

```powershell
adb install -r dist\MetasDePedidos.apk
```

> El APK de `dist\` está firmado con una clave de release propia (ver sección 5). Si más adelante generás un APK firmado con otra clave, Android no lo instalará encima: hay que desinstalar primero (se pierden los datos guardados).

---

## 3. Estructura del proyecto

```
apk\
├─ index.html                 Lanzador para PC: redirige a www\index.html
├─ abrir-en-pc.bat            Abre la app web en el navegador de la PC
├─ www\                       App web (lo que se empaqueta dentro del APK)
│  ├─ index.html              Estructura, marca Matsuri To Go y textos en portugués
│  ├─ styles.css              Estilos responsive, tema negro y rojo, áreas seguras
│  ├─ app.js                  Estado, cálculo de metas, récords, persistencia y eventos
│  ├─ manifest.webmanifest
│  └─ icons\                  Icono SVG y PNG para web (negro, rojo y crema)
├─ assets\                    PNG fuente para generar iconos y splash de Android
├─ scripts\
│  └─ generate-source-assets.mjs   Genera assets\*.png e iconos web a partir de código (sharp)
├─ android\                   Proyecto Android nativo (plantilla de Capacitor 9.2.0)
│  ├─ app\build.gradle        Configuración de la app y firma de release
│  ├─ app\release.keystore    Clave de firma del APK de release (NO compartir)
│  ├─ keystore.properties     Contraseñas de la clave (NO compartir)
│  └─ gradlew.bat             Gradle Wrapper 9.8.2
├─ dist\
│  └─ MetasDePedidos.apk      APK de release firmado, listo para instalar
├─ capacitor.config.json
├─ package.json
└─ README.md
```

Tamaños y dependencias principales: Capacitor `9.2.0`, `@capacitor/assets 4.0.0`, `sharp 0.35.6`, Android Gradle Plugin `9.4.1`, Gradle `9.8.2`.

---

## 4. Generar el APK vos mismo

### 4.1 Requisitos

| Herramienta | Versión usada | Notas |
|---|---|---|
| Node.js | 26.15.1 | Capacitor 9 exige Node **24 o superior** |
| JDK | 21.0.13.1 (Temurin) | Java 21; configurar `JAVA_HOME` |
| Android SDK | Platform `android-37.0` (API 37), Build-Tools `37.0.0`, Platform-Tools | **No** hace falta instalar Gradle: lo descarga el wrapper |

Instalación sugerida en Windows:

```powershell
winget install OpenJS.NodeJS.LTS
winget install EclipseAdoptium.Temurin.21.JDK
```

Para el Android SDK, la vía más simple es instalar **Android Studio** (https://developer.android.com/studio):

1. Abrir **SDK Manager** (Settings → Languages & Frameworks → Android SDK, o el icono de SDK Manager en la barra).
2. En **SDK Platforms** marcar **Android 17 (API 37)** / *Android SDK Platform 37.0*.
3. En **SDK Tools** marcar **Android SDK Build-Tools 37.0.0** y **Android SDK Platform-Tools**.
4. Aplicar/OK y aceptar las licencias.

Sin Android Studio, con las *Command line tools* (`cmdline-tools\latest\bin\sdkmanager.bat`):

```powershell
sdkmanager "platform-tools" "platforms/android-37.0" "build-tools/37.0.0"
# En versiones anteriores de sdkmanager el nombre puede ser "platforms;android-37.0" y "build-tools;37.0.0"
```

Variables de entorno (PowerShell; ajustar las rutas a las tuyas):

```powershell
$env:JAVA_HOME = "C:\Program Files\Eclipse Adoptium\jdk-21.x.x-hotspot"
$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
$env:Path = "$env:JAVA_HOME\bin;$env:ANDROID_HOME\platform-tools;$env:Path"
```

Verificar: `node -v`, `java -version`, `adb version`. Con Android Studio abierto, el proyecto también se puede abrir directamente desde la carpeta `android\`.

### 4.2 Compilar

Desde la carpeta del proyecto:

```powershell
cd C:\Users\Pichau\OneDrive\Desktop\apk
npm install
npx cap sync android
cd android
.\gradlew.bat assembleRelease
```

- **Resultado:** `android\app\build\outputs\apk\release\app-release.apk` (una copia es `dist\MetasDePedidos.apk`).
- La build de release aplica **R8** (`minifyEnabled` y `shrinkResources`), por eso el APK pesa ~3,35 MB.

Variantes útiles:

```powershell
.\gradlew.bat assembleDebug        # APK de depuración -> app\build\outputs\apk\debug\app-debug.apk
.\gradlew.bat clean assembleRelease
.\gradlew.bat --stop               # detener demonios de Gradle
```

Scripts de npm disponibles (`package.json`):

```powershell
npm run android:sync         # npx cap sync android (copia www\ al proyecto Android)
npm run android:apk          # cd android && gradlew.bat assembleDebug
npm run android:apk:release  # cd android && gradlew.bat assembleRelease
npm run android:open         # abrir el proyecto en Android Studio
npm run assets:source        # regenerar assets\*.png fuente
```

### 4.3 Si Gradle falla por bloqueos de archivos (OneDrive)

Si aparece un error como `Unable to delete directory ...\app\build\intermediates\...` o `AccessDeniedException` en `mergeDebugResources` / `packageDebugResources`, suele ser **OneDrive** indexando o sincronizando la carpeta `android\app\build` mientras Gradle la usa. Solución:

1. Pausar la sincronización de OneDrive (o, mejor, mover el proyecto a una carpeta local como `C:\dev\apk`).
2. `cd android; .\gradlew.bat --stop`
3. Borrar `android\app\build` (y `android\build` si hace falta).
4. Volver a ejecutar `.\gradlew.bat assembleRelease` (o `assembleDebug`).

---

## 5. Firma del APK

- La build de release se firma con `android\app\release.keystore` (alias `metasdepedidos`, RSA 2048, PKCS12) usando las credenciales de `android\keystore.properties`. Ambos archivos están en `.gitignore`; **no los publiques ni los compartas**.
- **Conservalos:** para instalar una actualización encima de la app existente, el APK nuevo debe estar firmado con la **misma** clave. Si se pierde, hay que generar otra y desinstalar la app antes de instalar la nueva versión (se borran los datos).
- `android\app\build.gradle` lee `keystore.properties` solo si existe; si no existe, la build de release sale sin firmar.

Regenerar la clave (solo si se perdió o se quiere una nueva):

```powershell
keytool -genkeypair -v -keystore android\app\release.keystore -storetype PKCS12 -alias metasdepedidos -keyalg RSA -keysize 2048 -validity 10000
```

Y crear `android\keystore.properties` con:

```
storeFile=release.keystore
storePassword=TU_CONTRASENA
keyAlias=metasdepedidos
keyPassword=TU_CONTRASENA
```

Verificar un APK:

```powershell
apksigner verify --print-certs dist\MetasDePedidos.apk
aapt2 dump badging dist\MetasDePedidos.apk
```

---

## 6. Editar la app

### Cambios en la interfaz o la lógica

1. Editar archivos en `www\`. Para probar rápido en la PC: doble clic en `index.html` (carpeta principal) o en `abrir-en-pc.bat`, que abren `www\index.html` en el navegador (los datos del navegador son independientes de los del celular).
2. `npx cap sync android` (copia `www\` a `android\app\src\main\assets\public`).
3. `cd android; .\gradlew.bat assembleRelease` y volver a instalar.

### Icono y splash

- `npm run assets:source` regenera los PNG fuente en `assets\` y los iconos web en `www\icons\` (colores, textos y dibujo definidos en `scripts\generate-source-assets.mjs`: fondo negro, sol rojo, comanda crema con checks rojos y texto «MATSURI TO GO» en el splash). El icono SVG `www\icons\icon.svg` se edita a mano con el mismo diseño.
- `npm run assets:android` (`npx capacitor-assets generate --android`) crea los mipmaps, iconos adaptativos y splash en `android\app\src\main\res\`. El splash es el mismo diseño negro y rojo en `drawable\` y `drawable-night\`.
- Después: `npx cap sync android` y recompilar.

### Detalles técnicos

- El APK declara el permiso `INTERNET` porque la plantilla de Capacitor lo necesita para servir los archivos locales del WebView (`http://localhost`); la app **no** hace pedidos de red ni usa servidor externo y funciona en modo avión.
- Pantalla completa edge-to-edge: `MainActivity` llama a `EdgeToEdge.enable(this)`; Capacitor 9 gestiona las barras del sistema (`SystemBars`, modo nativo por defecto o *passthrough* en WebView ≥ 140) y el CSS usa `env(safe-area-inset-*)` con `viewport-fit=cover`. El fondo de ventana (`app_window_background` en `values` y `values-night`) y `backgroundColor` de `capacitor.config.json` son `#0a0606` (el negro de la app) para que no haya franjas de otro color.
- Identidad Matsuri To Go: `color-scheme: dark` y variables CSS en `:root` (`www\styles.css`) con negro `#0a0606`, rojo `#d81b2c` / `#ff5d52` y crema `#fff4f0`; ya no hay variante clara. La cabecera muestra «Matsuri To Go» sobre «Metas de Pedidos».
- Splash generado en `drawable\` y `drawable-night\` (y variantes por orientación/densidad) con el mismo diseño negro y rojo.

---

## 7. Pruebas realizadas

- **176 comprobaciones funcionales** automatizadas con Chrome + Playwright (incluye la identidad Matsuri To Go: fondo `#0a0606`, texto crema y pestaña activa roja tanto con el sistema en claro como en oscuro): estado vacío, suma automática, botones +/−, límites de metas y calidad, faltantes/extras, totales de las 4 semanas, récords que persisten al bajar los números y al recargar, navegación entre meses, récords globales, modal de borrado (cancelar, Esc, clic fuera, confirmar), datos corrompidos y fuera de rango, persistencia en `localStorage`, sin errores de consola y sin peticiones externas.
- **Accesibilidad:** 0 violaciones en axe-core (WCAG 2.0/2.1/2.2 A/AA + buenas prácticas) en estado vacío, con datos, con metas cumplidas y mes completo, con el modal abierto y a 320 px, tanto con el teléfono en claro como en oscuro; navegación de pestañas con teclado.
- **Compatibilidad:** 17/17 comprobaciones superadas en Chrome 159, Edge 159, Firefox y WebKit 27.2 (motor de Safari).
- **Layout:** sin desplazamiento horizontal ni elementos cortados entre 320 y 768 px; capturas revisadas en la identidad Matsuri To Go.
- **Marca manual de calidad:** 11 comprobaciones específicas (✓ llena 100 %, ✗ llena 0 %, `aria-pressed` correcto, escribir un número quita la marca, cada semana es independiente, persiste al recargar).
- **Récords manuales:** 12 comprobaciones específicas (definir a mano día/semana, texto «Definido manualmente», actualización automática al superarse, un valor manual más alto se conserva, borrar con el campo vacío, límite y saneamiento, persistencia al recargar).
- **APK:** compilado con `assembleRelease`, firma verificada con `apksigner` (v2, certificado `CN=Metas de Pedidos`), manifiesto y recursos (iconos, splash, `assets/public/*` con el nuevo tema, la marca ✓/✗, récords editables y sin el resumen mensual) inspeccionados; 3.349.930 bytes, SHA-256 `19DA87B30D47A92738913AE1A5DC6A177F2E314C9DBA4B6ADA339B0A86782CDB`.

# Builds

`eas.json` contiene perfiles development, preview y production. `app.json` registra identificadores, icono, splash y permisos de cámara. La prueba local usa `expo export --platform android --platform ios` con un origen ficticio. Los bundles son JavaScript compilado por Metro y difieren de un APK, AAB o IPA instalable. Los builds nativos requieren SDK Android y Xcode, o EAS autorizado y credenciales de firma. [Perfiles de EAS](https://docs.expo.dev/build/eas-json/)

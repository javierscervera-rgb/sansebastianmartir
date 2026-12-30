/* Ajustes de la ruleta (/ruleta y /ruleta/gestion).
   RULETA_ENDPOINT: URL /exec del Apps Script de apps-script/ruleta.gs (vacío = sin conectar;
   la ruleta usa entonces personas.json y la gestión no puede guardar).
   RULETA_CARAS: cuántas fotos hay en caras/ (cara01.jpg … caraNN.jpg). */
window.RULETA_ENDPOINT = "https://script.google.com/macros/s/AKfycbzHRGCn0JpzZE8UlaKbhLrBiW22ru9R3DxJf5EH5Cr93AMIgtSeKaMrirHloHeCknsA/exec";
window.RULETA_CARAS = 22;
window.RULETA_N = 50;      // casillas de la ruleta (deben coincidir con N en apps-script/ruleta.gs)

/*
  CONFIGURACIÓN ÚNICA DE LA TIENDA LOKEBU
  La usan el navegador (checkout) y el servidor (funciones de Netlify), así los
  precios y el envío que ve el cliente son exactamente los que se cobran.
  Si cambiás un precio, cambialo SOLO acá.
*/
(function (root) {
  const CONFIG = {
    whatsapp: "5491135941335",

    productos: {
      "1": { nombre: "1 LOKEBU", precio: 39990, unidades: 1 },
      "2": { nombre: "Pack x2 LOKEBU", precio: 69990, unidades: 2 },
    },

    // Variante según el celular. "Mixto" (1 iPhone + 1 Android) solo existe en el pack x2.
    variantes: ["iOS", "Android", "Mixto"],
    variantesSoloPack: ["Mixto"],

    // Productos con envío a domicilio gratis (el costo del correo lo absorbe la tienda).
    envioGratis: ["2"],

    // Garantía de LOKEBU (la ley exige un mínimo de 6 meses; ofrecemos más).
    garantiaMeses: 12,

    // Data Fiscal de ARCA (formulario 960/D). Se completa con los datos del código que da ARCA:
    // link = el href del código (ej. "http://qr.afip.gob.ar/?qr=XXXX"), imagen = el src del <img>.
    // Mientras estén vacíos, el pie de la web no muestra nada.
    dataFiscal: { link: "http://qr.afip.gob.ar/?qr=R_-8zhHcDo70CqeQAUTmrQ,,", imagen: "https://www.afip.gob.ar/images/f960/DATAWEB.jpg" },
    // Videos de la guía de vinculación (guia.html). Subí el archivo a assets/videos/ y poné acá su ruta,
    // ej: ios: "assets/videos/vinculacion-ios.mp4". Vacío = no se muestra.
    videosGuia: { ios: "", android: "" },

    retiros: {
      "retiro-ituzaingo": "Retiro en Mansilla 928, Ituzaingó",
      "retiro-luzuriaga": "Retiro en Thames 689, Villa Luzuriaga",
    },

    // Correo Argentino PAQ.AR Clásico a domicilio, despachado desde Villa Luzuriaga.
    // Precios verificados en el panel de MiCorreo por zona.
    envio: {
      nombre: "Correo Argentino Clásico",
      plazo: "2 a 5 días hábiles",
      tarifas: { 1: 7755, 2: 8955, 3: 9750, 4: 9808 },
      // Zona por código de provincia (códigos de Correo Argentino).
      zonaPorProvincia: {
        A: 3, C: 1, D: 2, E: 2, F: 3, G: 3, H: 3, J: 3, K: 3, L: 2, M: 3, N: 3,
        P: 3, Q: 3, R: 3, S: 2, T: 3, U: 4, V: 4, W: 3, X: 2, Y: 4, Z: 4,
      },
    },

    provincias: {
      A: "Salta", B: "Buenos Aires", C: "CABA", D: "San Luis", E: "Entre Ríos",
      F: "La Rioja", G: "Santiago del Estero", H: "Chaco", J: "San Juan", K: "Catamarca",
      L: "La Pampa", M: "Mendoza", N: "Misiones", P: "Formosa", Q: "Neuquén",
      R: "Río Negro", S: "Santa Fe", T: "Tucumán", U: "Chubut", V: "Tierra del Fuego",
      W: "Corrientes", X: "Córdoba", Y: "Jujuy", Z: "Santa Cruz",
    },

    transferencia: {
      titular: "Valentina Miranda Loza",
      alias: "lokebu",
      banco: "Mercado Pago",
    },

    // Códigos de descuento: se aplican solo al precio del producto (no al envío).
    cupones: {
      TIKTOK: { porcentaje: 10, nombre: "Descuento TikTok" },
    },

    // Formas de pago. "efectivo" solo se ofrece con retiro en persona.
    pagos: ["mercadopago", "transferencia", "efectivo"],
  };

  // Zona de envío según provincia y CP. Buenos Aires se separa por código postal.
  CONFIG.zonaEnvio = function (provincia, cp) {
    if (provincia === "B") {
      const n = Number(cp);
      if (n >= 1600 && n <= 1999) return 1; // Conurbano
      if (n >= 8500) return 3;              // Sur de la provincia
      return 2;                             // Resto de la provincia
    }
    return CONFIG.envio.zonaPorProvincia[provincia] || null;
  };

  // "Retiro en Mansilla 928, Ituzaingó" -> "Mansilla 928, Ituzaingó".
  // También acepta el formato viejo "Retiro en Ituzaingó (Mansilla 928)" de pedidos anteriores.
  CONFIG.lugarRetiro = function (texto) {
    const t = String(texto || "").replace(/^Retiro en /, "").trim();
    const viejo = t.match(/^(.+?) \((.+)\)$/);
    return viejo ? `${viejo[2]}, ${viejo[1]}` : t;
  };

  // Link de Google Maps a la dirección de retiro.
  CONFIG.mapaRetiro = function (texto) {
    const lugar = CONFIG.lugarRetiro(texto);
    return lugar
      ? "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(lugar + ", Provincia de Buenos Aires, Argentina")
      : "";
  };

  // Devuelve el cupón válido ({ codigo, porcentaje, nombre }) o null.
  CONFIG.cupon = function (codigo) {
    const c = String(codigo || "").trim().toUpperCase();
    return CONFIG.cupones[c] ? { codigo: c, ...CONFIG.cupones[c] } : null;
  };
  // Monto del descuento en pesos. El precio final se redondea a la decena más cercana
  // (ej.: 39.990 con 10% = 35.990) y el descuento es la diferencia, así todo cierra.
  CONFIG.descuento = function (precio, codigo) {
    const c = CONFIG.cupon(codigo);
    if (!c) return 0;
    const final = Math.round((precio * (100 - c.porcentaje)) / 100 / 10) * 10;
    return precio - final;
  };

  // Nombre de la variante para mostrar ("iPhone (iOS)", "Android", "1 iPhone + 1 Android").
  // En el pack, "iOS" y "Android" son 2 unidades iguales.
  CONFIG.nombreVariante = function (variante, productoId) {
    const pack = productoId === "2";
    if (variante === "Mixto") return "1 iPhone + 1 Android";
    if (variante === "iOS") return pack ? "2 iPhone (iOS)" : "iPhone (iOS)";
    if (variante === "Android") return pack ? "2 Android" : "Android";
    return String(variante || "");
  };
  CONFIG.varianteValida = function (variante, productoId) {
    if (!CONFIG.variantes.includes(variante)) return false;
    return productoId === "2" || !CONFIG.variantesSoloPack.includes(variante);
  };
  CONFIG.tieneEnvioGratis = (productoId) => CONFIG.envioGratis.includes(String(productoId));

  CONFIG.costoEnvio = function (provincia, cp) {
    const zona = CONFIG.zonaEnvio(provincia, cp);
    return zona ? { zona, precio: CONFIG.envio.tarifas[zona] } : null;
  };

  if (typeof module !== "undefined" && module.exports) module.exports = CONFIG;
  else root.LOKEBU = CONFIG;
})(typeof window !== "undefined" ? window : this);

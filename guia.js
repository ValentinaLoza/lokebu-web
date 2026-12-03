/* Guía de vinculación: pestañas iPhone / Android y video opcional. */
(function () {
  const tabs = Array.from(document.querySelectorAll(".guia-tabs [role=tab]"));
  function elegir(tab) {
    tabs.forEach((t) => {
      const activo = t === tab;
      t.setAttribute("aria-selected", String(activo));
      document.getElementById(t.getAttribute("aria-controls")).hidden = !activo;
    });
    history.replaceState(null, "", tab.id === "tab-android" ? "#android" : "#iphone");
  }
  tabs.forEach((t) => t.addEventListener("click", () => elegir(t)));
  if (location.hash === "#android") elegir(document.getElementById("tab-android"));

  // Videos de vinculación: se muestran solo si están cargados en tienda-config.js (videosGuia).
  const videos = (window.LOKEBU && window.LOKEBU.videosGuia) || {};
  [["video-ios", videos.ios], ["video-android", videos.android]].forEach(([id, src]) => {
    const caja = document.getElementById(id);
    if (!caja || !src) return;
    caja.querySelector("video").src = src;
    caja.hidden = false;
  });
})();

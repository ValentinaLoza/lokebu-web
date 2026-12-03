/* Botón de arrepentimiento: envía la solicitud y muestra el código de trámite. */
(function () {
  document.getElementById("year").textContent = new Date().getFullYear();
  const form = document.getElementById("arrep-form");
  const err = document.getElementById("arrep-err");
  const params = new URLSearchParams(location.search);
  if (params.get("pedido")) form.pedido.value = params.get("pedido");

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    err.hidden = true;
    const btn = form.querySelector("button[type=submit]");
    const datos = Object.fromEntries(new FormData(form));
    btn.disabled = true;
    btn.textContent = "Enviando…";
    try {
      const res = await fetch("/api/arrepentimiento", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(datos),
      });
      const r = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(r.error || (res.status === 429 ? "Demasiados intentos, probá en un minuto" : "No pudimos registrar la solicitud"));
      document.getElementById("arrep-codigo").textContent = r.codigo;
      form.hidden = true;
      document.getElementById("arrep-ok").hidden = false;
    } catch (ex) {
      err.textContent = ex.message + ". Si sigue fallando, escribinos por WhatsApp.";
      err.hidden = false;
      btn.disabled = false;
      btn.textContent = "Enviar solicitud";
    }
  });
})();

(() => {
  const form = document.getElementById("contactForm");
  const status = document.getElementById("contactStatus");
  const client = window.AgroConectaSupabase && window.AgroConectaSupabase.client;
  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    if (!client) {
      status.textContent = "El servicio de contacto no está configurado todavía.";
      status.dataset.state = "error";
      return;
    }
    const data = new FormData(form);
    const submit = form.querySelector('[type="submit"]');
    submit.disabled = true;
    try {
      const { error } = await client.from("contact_messages").insert({
        name:data.get("name").trim(),
        email:data.get("email").trim().toLowerCase(),
        topic:data.get("topic"),
        message:data.get("message").trim()
      });
      if (error) throw error;
      status.textContent = "Mensaje enviado. Gracias por comunicarte con AgroConecta.";
      status.dataset.state = "success";
      form.reset();
    } catch (error) {
      status.textContent = `No se pudo enviar el mensaje: ${error.message}`;
      status.dataset.state = "error";
    } finally {
      submit.disabled = false;
    }
  });
})();

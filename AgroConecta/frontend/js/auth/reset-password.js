(() => {
  const form = document.getElementById("resetPasswordForm");
  const password = form.elements.password;
  const confirmation = form.elements.passwordConfirm;
  const status = document.getElementById("resetStatus");
  const client = window.AgroConectaSupabase && window.AgroConectaSupabase.client;

  function setStatus(message, state) {
    status.textContent = message;
    if (state) status.dataset.state = state;
    else delete status.dataset.state;
  }

  function updatePasswordValidity() {
    confirmation.setCustomValidity(
      confirmation.value && confirmation.value !== password.value ? "Las contraseñas no coinciden." : ""
    );
  }

  document.querySelectorAll("[data-password-toggle]").forEach(button => {
    button.addEventListener("click", () => {
      const input = document.getElementById(button.dataset.passwordToggle);
      const visible = input.type === "password";
      input.type = visible ? "text" : "password";
      button.textContent = visible ? "Ocultar" : "Mostrar";
      button.setAttribute("aria-pressed", String(visible));
    });
  });

  form.addEventListener("input", updatePasswordValidity);

  form.addEventListener("submit", async event => {
    event.preventDefault();
    updatePasswordValidity();
    if (!form.reportValidity()) return;
    if (!client) {
      setStatus(
        window.AgroConectaSupabase && window.AgroConectaSupabase.errorMessage
          ? window.AgroConectaSupabase.errorMessage
          : "La conexión con Supabase no está disponible.",
        "error"
      );
      return;
    }

    const button = form.querySelector('[type="submit"]');
    button.disabled = true;
    button.textContent = "Actualizando…";
    try {
      const { data, error: sessionError } = await client.auth.getSession();
      if (sessionError) throw sessionError;
      if (!data.session) {
        setStatus("El enlace de recuperación no es válido o ya venció. Solicita uno nuevo desde el inicio de sesión.", "error");
        return;
      }

      const { error } = await client.auth.updateUser({ password: password.value });
      if (error) throw error;
      setStatus("Contraseña actualizada. Te llevaremos al inicio de sesión.", "success");
      form.reset();
      window.setTimeout(() => window.location.replace(window.AgroRoutes.page("index.html")), 1800);
    } catch (error) {
      setStatus(`No se pudo actualizar la contraseña: ${error.message}`, "error");
    } finally {
      button.disabled = false;
      button.textContent = "Guardar contraseña";
    }
  });
})();

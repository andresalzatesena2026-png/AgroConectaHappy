(() => {
  const authOverlay = document.getElementById("authOverlay");
  const authModal = authOverlay.querySelector(".auth-modal");
  const loginPanel = document.getElementById("loginPanel");
  const registerPanel = document.getElementById("registerPanel");
  const loginTab = document.getElementById("loginTab");
  const registerTab = document.getElementById("registerTab");
  const loginForm = document.getElementById("loginForm");
  const registerForm = document.getElementById("registerForm");
  const organizationField = document.getElementById("organizationField");
  const organizationLabel = document.getElementById("organizationLabel");
  const mobileLayout = window.matchMedia("(max-width: 900px)");
  let activeMode = "login";
  let authTrigger = null;

  function setStatus(element, message, state) {
    element.textContent = message;
    if (state) element.dataset.state = state;
    else delete element.dataset.state;
  }

  function updatePanelAccessibility() {
    const mobile = mobileLayout.matches;
    const loginInactive = mobile && activeMode !== "login";
    const registerInactive = mobile && activeMode !== "register";
    loginPanel.inert = loginInactive;
    registerPanel.inert = registerInactive;
    loginPanel.setAttribute("aria-hidden", String(loginInactive));
    registerPanel.setAttribute("aria-hidden", String(registerInactive));
  }

  function setAuthMode(mode) {
    activeMode = mode === "register" ? "register" : "login";
    authModal.dataset.mode = activeMode;
    const registering = activeMode === "register";
    loginTab.classList.toggle("active", !registering);
    registerTab.classList.toggle("active", registering);
    loginTab.setAttribute("aria-selected", String(!registering));
    registerTab.setAttribute("aria-selected", String(registering));
    updatePanelAccessibility();

    if (mobileLayout.matches) {
      const activeForm = registering ? registerForm : loginForm;
      const firstField = activeForm.querySelector("input:not([type=hidden])");
      if (firstField) firstField.focus({ preventScroll: true });
    } else {
      (registering ? registerPanel : loginPanel).scrollTop = 0;
    }
  }

  window.openAuth = function (mode = "login") {
    if (!authOverlay.classList.contains("open")) {
      const activeElement = document.activeElement;
      authTrigger = activeElement instanceof HTMLElement && activeElement !== document.body
        ? activeElement
        : null;
    }
    authOverlay.classList.add("open");
    authOverlay.setAttribute("aria-hidden", "false");
    document.body.classList.add("modal-open");
    setAuthMode(mode);
  };

  window.closeAuth = function () {
    authOverlay.classList.remove("open");
    authOverlay.setAttribute("aria-hidden", "true");
    document.body.classList.remove("modal-open");
    if (authTrigger && authTrigger.isConnected) authTrigger.focus();
    authTrigger = null;
  };

  function setBackendUnavailable(statusElement) {
    const service = window.AgroConectaSupabase;
    const message = service && service.errorMessage
      ? service.errorMessage
      : "La autenticación no está disponible porque falta configurar Supabase.";
    setStatus(statusElement, message, "error");
  }

  function getClient(statusElement) {
    const service = window.AgroConectaSupabase;
    if (!service || !service.client) {
      setBackendUnavailable(statusElement);
      return null;
    }
    if (window.location.protocol === "file:") {
      setStatus(statusElement, "Abre el sitio desde localhost o HTTPS para usar Supabase; no funciona desde file://.", "error");
      return null;
    }
    return service.client;
  }

  function setBusy(form, busy, label) {
    const button = form.querySelector('[type="submit"]');
    if (!button) return;
    if (busy) {
      button.dataset.originalLabel = button.textContent;
      button.textContent = label;
    } else if (button.dataset.originalLabel) {
      button.textContent = button.dataset.originalLabel;
      delete button.dataset.originalLabel;
    }
    button.disabled = busy;
  }

  function normalizeEmail(input) {
    input.value = input.value.trim().toLowerCase();
    return input.value;
  }

  function loginErrorMessage(message) {
    const normalized = message.toLowerCase();
    if (normalized.includes("invalid login credentials")) return "El correo o la contraseña no son correctos.";
    if (normalized.includes("email not confirmed")) return "Confirma tu correo desde el enlace que te enviamos antes de iniciar sesión.";
    return `No se pudo iniciar sesión: ${message}`;
  }

  function registerErrorMessage(message) {
    const normalized = message.toLowerCase();
    if (normalized.includes("already registered") || normalized.includes("already exists")) {
      return "No se pudo crear la cuenta. Si ese correo ya está registrado, inicia sesión o recupera tu contraseña.";
    }
    return `No se pudo crear la cuenta: ${message}`;
  }

  const loginButton = document.getElementById("loginButton");
  let isAuthenticated = false;

  async function syncAccountButton() {
    const client = window.AgroConectaSupabase && window.AgroConectaSupabase.client;
    if (!client) {
      isAuthenticated = false;
      loginButton.textContent = "Mi cuenta";
      return;
    }
    const { data } = await client.auth.getSession();
    isAuthenticated = Boolean(data.session);
    loginButton.textContent = isAuthenticated ? "Mi cuenta" : "Mi cuenta";
  }

  loginButton.addEventListener("click", () => {
    if (isAuthenticated) {
      window.location.assign(window.AgroRoutes.page("account.html"));
      return;
    }
    window.openAuth("login");
  });
  syncAccountButton();
  document.getElementById("sellerButton").addEventListener("click", () => {
    const producerRole = registerForm.querySelector('input[name="role"][value="producer"]');
    producerRole.checked = true;
    producerRole.dispatchEvent(new Event("change", { bubbles:true }));
    window.openAuth("register");
  });
  document.getElementById("closeAuth").addEventListener("click", window.closeAuth);
  document.querySelectorAll("[data-auth]").forEach(button => {
    button.addEventListener("click", () => window.openAuth(button.dataset.auth));
  });
  document.querySelectorAll("[data-switch-auth]").forEach(button => {
    button.addEventListener("click", () => {
      setAuthMode(button.dataset.switchAuth);
      const panel = button.dataset.switchAuth === "register" ? registerPanel : loginPanel;
      panel.scrollIntoView({ block: "nearest", behavior: "smooth" });
    });
  });

  authOverlay.addEventListener("click", event => {
    if (event.target === authOverlay) window.closeAuth();
  });
  loginTab.addEventListener("click", () => setAuthMode("login"));
  registerTab.addEventListener("click", () => setAuthMode("register"));
  if (typeof mobileLayout.addEventListener === "function") {
    mobileLayout.addEventListener("change", updatePanelAccessibility);
  } else {
    mobileLayout.addListener(updatePanelAccessibility);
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

  registerForm.querySelectorAll('input[name="role"]').forEach(input => {
    input.addEventListener("change", () => {
      const labels = {
        producer: "Nombre de tu finca o unidad productiva",
        merchant: "Nombre de tu negocio comercial",
        seller: "Nombre de tu emprendimiento"
      };
      organizationField.hidden = input.value === "buyer";
      if (input.value === "buyer") {
        registerForm.elements.organizationName.value = "";
        return;
      }
      organizationLabel.textContent = labels[input.value];
    });
  });

  registerForm.addEventListener("input", event => {
    if (event.target.name === "password" || event.target.name === "passwordConfirm") {
      const password = registerForm.elements.password;
      const confirmation = registerForm.elements.passwordConfirm;
      confirmation.setCustomValidity(
        confirmation.value && confirmation.value !== password.value ? "Las contraseñas no coinciden." : ""
      );
    }
    if (event.target.name === "fullName") {
      event.target.setCustomValidity(event.target.value.trim().length < 3 ? "Escribe tu nombre completo." : "");
    }
    if (event.target.name === "email") event.target.setCustomValidity("");
    setStatus(document.getElementById("registerStatus"), "", "");
  });

  loginForm.addEventListener("input", () => setStatus(document.getElementById("loginStatus"), "", ""));

  loginForm.addEventListener("submit", async event => {
    event.preventDefault();
    const status = document.getElementById("loginStatus");
    const emailInput = loginForm.elements.email;
    const email = normalizeEmail(emailInput);
    if (!loginForm.reportValidity()) return;

    const client = getClient(status);
    if (!client) return;

    setBusy(loginForm, true, "Validando…");
    try {
      const { error } = await client.auth.signInWithPassword({
        email,
        password: loginForm.elements.password.value
      });
      if (error) {
        setStatus(status, loginErrorMessage(error.message), "error");
        return;
      }
      window.location.assign(window.AgroRoutes.page("account.html"));
    } catch (error) {
      setStatus(status, `Error de conexión al iniciar sesión: ${error.message}`, "error");
    } finally {
      setBusy(loginForm, false);
    }
  });

  registerForm.addEventListener("submit", async event => {
    event.preventDefault();
    const status = document.getElementById("registerStatus");
    const fullName = registerForm.elements.fullName;
    fullName.value = fullName.value.trim();
    fullName.setCustomValidity(fullName.value.length < 3 ? "Escribe tu nombre completo." : "");
    const email = normalizeEmail(registerForm.elements.email);
    const role = registerForm.elements.role.value;
    if (!registerForm.reportValidity()) return;

    const client = getClient(status);
    if (!client) return;

    const metadata = {
      full_name: fullName.value,
      phone: registerForm.elements.phone.value.trim() || null,
      role,
      organization_name: registerForm.elements.organizationName.value.trim() || null
    };

    setBusy(registerForm, true, "Creando cuenta…");
    try {
      const { data, error } = await client.auth.signUp({
        email,
        password: registerForm.elements.password.value,
        options: {
          data: metadata,
          emailRedirectTo: window.AgroRoutes.page("account.html")
        }
      });
      if (error) {
        setStatus(status, registerErrorMessage(error.message), "error");
        return;
      }
      if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
        setStatus(status, "No se pudo crear la cuenta. Si ese correo ya está registrado, inicia sesión o recupera tu contraseña.", "error");
        return;
      }
      if (data.session) {
        window.location.assign(window.AgroRoutes.page("account.html"));
        return;
      }
      setStatus(status, "Cuenta creada. Revisa tu correo para confirmar la dirección antes de iniciar sesión.", "success");
      registerForm.reset();
      organizationField.hidden = true;
      document.querySelectorAll("[data-password-toggle]").forEach(button => {
        button.textContent = "Mostrar";
        button.setAttribute("aria-pressed", "false");
      });
    } catch (error) {
      setStatus(status, `Error de conexión al crear la cuenta: ${error.message}`, "error");
    } finally {
      setBusy(registerForm, false);
    }
  });

  document.getElementById("forgotPassword").addEventListener("click", async event => {
    event.preventDefault();
    const status = document.getElementById("loginStatus");
    const emailInput = loginForm.elements.email;
    normalizeEmail(emailInput);
    if (!emailInput.reportValidity()) {
      emailInput.focus();
      return;
    }
    const client = getClient(status);
    if (!client) return;

    try {
      const { error } = await client.auth.resetPasswordForEmail(emailInput.value, {
        redirectTo: window.AgroRoutes.page("reset-password.html")
      });
      if (error) {
        setStatus(status, `No se pudo enviar el enlace de recuperación: ${error.message}`, "error");
        return;
      }
      setStatus(status, "Si el correo está asociado a una cuenta, recibirás instrucciones para recuperar el acceso.", "success");
    } catch (error) {
      setStatus(status, `Error de conexión al solicitar la recuperación: ${error.message}`, "error");
    }
  });

  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && authOverlay.classList.contains("open")) window.closeAuth();
  });

  setAuthMode("login");
  if (new URLSearchParams(window.location.search).get("auth") === "login") {
    window.openAuth("login");
  }
})();

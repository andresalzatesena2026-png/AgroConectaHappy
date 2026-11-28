(() => {
  const config = window.AGROCONECTA_SUPABASE_CONFIG || {};
  const sdk = window.supabase;
  let client = null;
  let errorMessage = "";

  if (!sdk || typeof sdk.createClient !== "function") {
    errorMessage = "No se pudo cargar Supabase. Comprueba tu conexión e inténtalo de nuevo.";
  } else if (!config.url || !config.publishableKey) {
    errorMessage = "Pega la URL del proyecto y la clave pública en frontend/js/config/supabase-config.js.";
  } else {
    let projectUrl;
    try {
      projectUrl = new URL(config.url);
    } catch (error) {
      errorMessage = "La URL del proyecto Supabase no tiene un formato válido.";
    }

    if (!errorMessage && projectUrl.protocol !== "https:" &&
        !(projectUrl.protocol === "http:" && ["localhost", "127.0.0.1"].includes(projectUrl.hostname))) {
      errorMessage = "La URL de Supabase debe usar HTTPS.";
    }

    if (!errorMessage && (projectUrl.pathname !== "/" || projectUrl.search || projectUrl.hash)) {
      errorMessage = "Usa la URL base del proyecto Supabase, sin /rest, rutas ni parámetros.";
    }

    if (!errorMessage) {
      client = sdk.createClient(config.url, config.publishableKey, {
        auth: {
          autoRefreshToken: true,
          detectSessionInUrl: true,
          persistSession: true
        }
      });
    }
  }

  window.AgroConectaSupabase = Object.freeze({ client, errorMessage });
})();

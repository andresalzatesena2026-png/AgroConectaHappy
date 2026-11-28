(() => {
  const client = window.AgroConectaSupabase && window.AgroConectaSupabase.client;
  const locked = document.getElementById("adminLocked");
  const workspace = document.getElementById("adminWorkspace");
  const table = document.getElementById("adminTable");
  const status = document.getElementById("adminStatus");
  let state = { listings:[], reports:[], users:[], contacts:[] };

  function escapeHTML(value) {
    const node = document.createElement("div");
    node.textContent = value || "";
    return node.innerHTML;
  }

  function renderListings() {
    table.innerHTML = `<table class="admin-table"><thead><tr><th>Publicación</th><th>Ubicación</th><th>Estado</th><th>Acción</th></tr></thead><tbody>${state.listings.map(item => `<tr><td>${escapeHTML(item.title)}</td><td>${escapeHTML(item.location)}</td><td>${escapeHTML(item.status)}</td><td><button class="admin-action" type="button" data-block="${item.id}" data-status="${item.status === "blocked" ? "active" : "blocked"}">${item.status === "blocked" ? "Restaurar" : "Bloquear"}</button></td></tr>`).join("")}</tbody></table>`;
  }

  function renderReports() {
    table.innerHTML = `<table class="admin-table"><thead><tr><th>Motivo</th><th>Detalles</th><th>Estado</th><th>Acción</th></tr></thead><tbody>${state.reports.map(item => `<tr><td>${escapeHTML(item.reason)}</td><td>${escapeHTML(item.details || "Sin detalles")}</td><td>${escapeHTML(item.status)}</td><td>${item.status === "resolved" ? "Resuelto" : `<button class="admin-action" type="button" data-resolve="${escapeHTML(item.id)}">Resolver</button>`}</td></tr>`).join("")}</tbody></table>`;
  }

  function renderUsers() {
    table.innerHTML = `<table class="admin-table"><thead><tr><th>Nombre</th><th>Rol</th><th>Registro</th></tr></thead><tbody>${state.users.map(item => `<tr><td>${escapeHTML(item.full_name)}</td><td>${escapeHTML(item.role)}</td><td>${new Date(item.created_at).toLocaleDateString("es-CO")}</td></tr>`).join("")}</tbody></table>`;
  }

  function renderContacts() {
    table.innerHTML = `<table class="admin-table"><thead><tr><th>Contacto</th><th>Asunto</th><th>Mensaje</th><th>Estado</th><th>Acción</th></tr></thead><tbody>${state.contacts.map(item => `<tr><td>${escapeHTML(item.name)}<br /><a href="mailto:${encodeURIComponent(item.email)}">${escapeHTML(item.email)}</a></td><td>${escapeHTML(item.topic)}</td><td>${escapeHTML(item.message)}</td><td>${escapeHTML(item.status)}</td><td>${item.status === "resolved" ? "Resuelto" : `<button class="admin-action" type="button" data-resolve-contact="${escapeHTML(item.id)}">Resolver</button>`}</td></tr>`).join("")}</tbody></table>`;
  }

  document.querySelectorAll("[data-admin-tab]").forEach(button => {
    button.addEventListener("click", () => {
      document.querySelectorAll("[data-admin-tab]").forEach(item => item.classList.remove("active"));
      button.classList.add("active");
      if (button.dataset.adminTab === "listings") renderListings();
      if (button.dataset.adminTab === "reports") renderReports();
      if (button.dataset.adminTab === "users") renderUsers();
      if (button.dataset.adminTab === "contacts") renderContacts();
    });
  });

  table.addEventListener("click", async event => {
    const block = event.target.closest("[data-block]");
    const resolve = event.target.closest("[data-resolve]");
    const resolveContact = event.target.closest("[data-resolve-contact]");
    try {
      if (block) {
        const { error } = await client.from("listings").update({ status:block.dataset.status }).eq("id", block.dataset.block);
        if (error) throw error;
        await loadAdmin();
      }
      if (resolve) {
        const { error } = await client.from("reports").update({ status:"resolved" }).eq("id", resolve.dataset.resolve);
        if (error) throw error;
        await loadAdmin();
      }
      if (resolveContact) {
        const { error } = await client.from("contact_messages").update({ status:"resolved" }).eq("id", resolveContact.dataset.resolveContact);
        if (error) throw error;
        await loadAdmin();
      }
    } catch (error) {
      status.textContent = error.message;
    }
  });

  async function loadAdmin() {
    const [listings, reports, users, contacts] = await Promise.all([
      client.from("listings").select("id,title,location,status").order("created_at", { ascending:false }),
      client.from("reports").select("id,reason,details,status").order("created_at", { ascending:false }),
      client.from("profiles").select("id,full_name,role,created_at"),
      client.from("contact_messages").select("id,name,email,topic,message,status,created_at").order("created_at", { ascending:false })
    ]);
    if (listings.error) throw listings.error;
    if (reports.error) throw reports.error;
    if (users.error) throw users.error;
    if (contacts.error) throw contacts.error;
    state = { listings:listings.data || [], reports:reports.data || [], users:users.data || [], contacts:contacts.data || [] };
    document.getElementById("kpiListings").textContent = state.listings.length;
    document.getElementById("kpiActive").textContent = state.listings.filter(item => item.status === "active").length;
    document.getElementById("kpiReports").textContent = state.reports.filter(item => item.status !== "resolved").length;
    document.getElementById("kpiUsers").textContent = state.users.length;
    const activeTab = document.querySelector("[data-admin-tab].active")?.dataset.adminTab || "listings";
    if (activeTab === "reports") renderReports();
    else if (activeTab === "users") renderUsers();
    else if (activeTab === "contacts") renderContacts();
    else renderListings();
  }

  (async () => {
    if (!client) {
      locked.innerHTML = '<p class="empty-dashboard">Supabase no está configurado.</p>';
      return;
    }
    try {
      const { data:userData, error:userError } = await client.auth.getUser();
      if (userError) throw userError;
      if (!userData.user) {
        window.location.replace(window.AgroRoutes.page("403.html"));
        return;
      }
      const { data:profile, error:profileError } = await client.from("profiles").select("is_admin").eq("id", userData.user.id).maybeSingle();
      if (profileError) throw profileError;
      if (!profile?.is_admin) {
        window.location.replace(window.AgroRoutes.page("403.html"));
        return;
      }
      locked.hidden = true;
      workspace.hidden = false;
      await loadAdmin();
    } catch (error) {
      locked.innerHTML = `<p class="empty-dashboard">${escapeHTML(error.message)}</p>`;
    }
  })();
})();

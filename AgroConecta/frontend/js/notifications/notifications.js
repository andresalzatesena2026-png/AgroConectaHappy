(() => {
  const client = window.AgroConectaSupabase && window.AgroConectaSupabase.client;
  const panel = document.getElementById("noticePanel");
  const status = document.getElementById("notificationStatus");
  let currentUser;

  function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[character]);
  }

  async function loadNotifications() {
    const { data, error } = await client.from("notifications").select("*").eq("user_id", currentUser.id).order("created_at", { ascending:false });
    if (error) throw error;
    if (!data?.length) {
      panel.innerHTML = '<p class="empty-dashboard">No tienes notificaciones.</p>';
      return;
    }
    panel.innerHTML = data.map(item => {
      let internalLink = null;
      if (item.link) {
        try {
          const parsed = new URL(item.link, window.location.origin);
          if (parsed.origin === window.location.origin) internalLink = parsed.href;
        } catch (error) {
          internalLink = null;
        }
      }
      return `
        <article class="notice-item ${item.read_at ? "" : "unread"}" data-notice="${escapeHTML(item.id)}">
          <strong>${escapeHTML(item.title)}</strong>
          <span>${escapeHTML(item.body || item.type)} · ${new Date(item.created_at).toLocaleString("es-CO")}</span>
          ${internalLink ? `<br /><a href="${escapeHTML(internalLink)}">Abrir</a>` : ""}
          ${item.read_at ? "" : '<br /><button type="button" data-read-notice>Marcar como leída</button>'}
        </article>`;
    }).join("");
  }

  panel.addEventListener("click", async event => {
    const button = event.target.closest("[data-read-notice]");
    if (!button) return;
    const notice = button.closest("[data-notice]");
    button.disabled = true;
    try {
      const { error } = await client.from("notifications").update({ read_at:new Date().toISOString() }).eq("id", notice.dataset.notice).eq("user_id", currentUser.id);
      if (error) throw error;
      await loadNotifications();
    } catch (error) {
      status.textContent = `No se pudo actualizar la notificación: ${error.message}`;
      button.disabled = false;
    }
  });

  document.getElementById("markAllRead").addEventListener("click", async () => {
    const button = document.getElementById("markAllRead");
    button.disabled = true;
    try {
      const { error } = await client.from("notifications").update({ read_at:new Date().toISOString() }).eq("user_id", currentUser.id).is("read_at", null);
      if (error) throw error;
      await loadNotifications();
      status.textContent = "";
    } catch (error) {
      status.textContent = `No se pudieron marcar todas como leídas: ${error.message}`;
    } finally {
      button.disabled = false;
    }
  });

  (async () => {
    if (!client) {
      panel.innerHTML = '<p class="empty-dashboard">Supabase no está configurado.</p>';
      return;
    }
    try {
      const { data, error } = await client.auth.getSession();
      if (error) throw error;
      if (!data.session?.user) {
        window.location.replace(`${window.AgroRoutes.page("index.html")}?auth=login`);
        return;
      }
      currentUser = data.session.user;
      await loadNotifications();
    } catch (error) {
      panel.innerHTML = `<p class="empty-dashboard">${escapeHTML(error.message)}</p>`;
    }
  })();
})();

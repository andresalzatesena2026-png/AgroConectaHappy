(() => {
  const client = window.AgroConectaSupabase && window.AgroConectaSupabase.client;
  const list = document.getElementById("conversationList");
  const thread = document.getElementById("messageThread");
  const title = document.getElementById("messageTitle");
  const form = document.getElementById("messageCompose");
  const status = document.getElementById("messageStatus");
  let currentUser;
  let activeConversation;

  async function requireAuth() {
    if (!client) throw new Error("Supabase no está configurado.");
    const { data, error } = await client.auth.getSession();
    if (error) throw error;
    if (!data.session?.user) {
      window.location.replace(`${window.AgroRoutes.page("index.html")}?auth=login`);
      return null;
    }
    return data.session.user;
  }

  function escapeHTML(value) {
    const node = document.createElement("div");
    node.textContent = value || "";
    return node.innerHTML;
  }

  async function loadConversations() {
    const { data, error } = await client.from("conversations").select("id,buyer_id,seller_id,listing_id,created_at").or(`buyer_id.eq.${currentUser.id},seller_id.eq.${currentUser.id}`).order("created_at", { ascending:false });
    if (error) throw error;
    if (!data?.length) {
      list.innerHTML = '<p class="empty-dashboard">Todavía no tienes conversaciones.</p>';
      return;
    }
    list.innerHTML = data.map(conversation => {
      const otherId = conversation.buyer_id === currentUser.id ? conversation.seller_id : conversation.buyer_id;
      return `<button type="button" class="conversation-item" data-conversation="${conversation.id}" data-other="${otherId}"><strong>Conversación agrícola</strong><span>Abierta ${new Date(conversation.created_at).toLocaleDateString("es-CO")}</span></button>`;
    }).join("");
    const requestedId = new URLSearchParams(window.location.search).get("conversation");
    if (requestedId) {
      const requestedConversation = Array.from(list.querySelectorAll("[data-conversation]"))
        .find(button => button.dataset.conversation === requestedId);
      if (requestedConversation) requestedConversation.click();
      else status.textContent = "La conversación solicitada no está disponible en esta cuenta.";
    }
  }

  async function loadMessages(conversationId) {
    activeConversation = conversationId;
    const { data, error } = await client.from("messages").select("id,sender_id,body,created_at").eq("conversation_id", conversationId).order("created_at");
    if (error) throw error;
    title.textContent = "Conversación";
    thread.innerHTML = data?.length ? data.map(message => `
      <article class="message-bubble ${message.sender_id === currentUser.id ? "mine" : ""}">
        ${escapeHTML(message.body)}
        <time>${new Date(message.created_at).toLocaleString("es-CO")}</time>
      </article>
    `).join("") : '<p class="empty-dashboard">Escribe el primer mensaje.</p>';
    thread.scrollTop = thread.scrollHeight;
    form.hidden = false;
  }

  list.addEventListener("click", event => {
    const button = event.target.closest("[data-conversation]");
    if (!button) return;
    list.querySelectorAll(".conversation-item").forEach(item => item.classList.remove("active"));
    button.classList.add("active");
    loadMessages(button.dataset.conversation).catch(error => { status.textContent = error.message; });
  });

  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (!activeConversation) return;
    const input = document.getElementById("messageInput");
    const body = input.value.trim();
    if (!body) return;
    try {
      const { error } = await client.from("messages").insert({ conversation_id:activeConversation, sender_id:currentUser.id, body });
      if (error) throw error;
      input.value = "";
      await loadMessages(activeConversation);
    } catch (error) {
      status.textContent = `No se pudo enviar: ${error.message}`;
    }
  });

  (async () => {
    try {
      currentUser = await requireAuth();
      if (!currentUser) return;
      await loadConversations();
    } catch (error) {
      status.textContent = error.message;
      list.innerHTML = `<p class="empty-dashboard">${escapeHTML(error.message)}</p>`;
    }
  })();
})();

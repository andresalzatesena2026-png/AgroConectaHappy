(() => {
  const data = window.AgroConectaCatalog;
  const params = new URLSearchParams(window.location.search);
  const id = params.get("id");
  const source = params.get("source");
  const container = document.getElementById("productDetail");
  const client = window.AgroConectaSupabase && window.AgroConectaSupabase.client;
  const showDemoContent = ["localhost", "127.0.0.1"].includes(window.location.hostname);
  function escapeHTML(value) {
    const node = document.createElement("div");
    node.textContent = value || "";
    return node.innerHTML;
  }

  function addToCart(product) {
    const status = container.querySelector("[data-cart-add-status]");
    try {
      window.AgroCart.add(product);
      status.textContent = `${product.name} se agregó al carrito.`;
      status.dataset.state = "success";
    } catch (error) {
      status.textContent = error.message;
      status.dataset.state = "error";
    }
  }

  async function getSessionUser() {
    const { data, error } = await client.auth.getSession();
    if (error) throw error;
    return data.session?.user || null;
  }

  function renderDemo() {
    const product = data.products.find(item => item.id === id);
    if (!product) {
      container.innerHTML = `<section class="catalog-empty"><strong>Publicación no encontrada</strong><p>Puede haber sido retirada o el enlace no es válido.</p><a class="catalog-card-link" href="pages/catalog.html">Volver al catálogo</a></section>`;
      document.title = "Producto no encontrado - AgroConecta";
      return;
    }
    const category = data.categories.find(item => item.id === product.category);
    document.title = `${product.name} ${product.variety} - AgroConecta`;
    container.innerHTML = `
      <nav class="breadcrumbs"><a href="pages/index.html">Inicio</a><span>/</span><a href="pages/catalog.html">Catálogo</a><span>/</span><a href="pages/catalog.html?category=${product.category}">${category?.name || "Productos"}</a></nav>
      <section class="detail-layout">
        <div class="detail-gallery"><img src="${product.image}" alt="${product.name} ${product.variety}" /></div>
        <div class="detail-information">
          <span class="section-kicker">${category?.name || "Producto"} · DEMO</span>
          <h1>${product.name} <small>${product.variety}</small></h1>
          <div class="detail-price">${window.AgroMedia.formatCOP(product.price)} <span>/ ${product.unit}</span></div>
          <dl class="detail-facts">
            <div><dt>Variedad</dt><dd>${product.variety}</dd></div><div><dt>Ubicación</dt><dd>${product.location}</dd></div><div><dt>Disponibilidad</dt><dd>${product.availability}</dd></div><div><dt>Tipo de vendedor</dt><dd>${product.vendorType}</dd></div><div><dt>Vendedor</dt><dd>${product.vendor}</dd></div>
          </dl>
          <p class="detail-demo-copy">Esta es una publicación de demostración. Los precios, productos y datos del vendedor no son ofertas reales.</p>
          <div class="detail-actions"><button type="button" id="detailFavorite">♡ Guardar favorito</button>${product.price == null || product.availability === "Agotado" ? "" : '<button type="button" id="detailAddToCart">Agregar al carrito</button>'}<a href="pages/catalog.html">Ver catálogo</a></div>
          <p class="cart-add-status" data-cart-add-status role="status" aria-live="polite"></p>
        </div>
      </section>`;
    const favoriteButton = document.getElementById("detailFavorite");
    let favorites = [];
    try {
      const saved = JSON.parse(localStorage.getItem("agroconecta-favorites") || "[]");
      if (Array.isArray(saved)) favorites = saved;
    } catch (error) {
      console.warn("No se pudieron leer los favoritos DEMO guardados.", error);
    }
    if (favorites.includes(product.id)) { favoriteButton.classList.add("active"); favoriteButton.textContent = "♥ Guardado"; }
    favoriteButton.addEventListener("click", event => {
      const active = event.currentTarget.classList.toggle("active");
      event.currentTarget.textContent = active ? "♥ Guardado" : "♡ Guardar favorito";
      let stored = [];
      try {
        const saved = JSON.parse(localStorage.getItem("agroconecta-favorites") || "[]");
        if (Array.isArray(saved)) stored = saved;
      } catch (error) {
        console.warn("No se pudieron leer los favoritos DEMO guardados.", error);
      }
      const next = active ? [...new Set([...stored, product.id])] : stored.filter(value => value !== product.id);
      localStorage.setItem("agroconecta-favorites", JSON.stringify(next));
    });
    const addButton = document.getElementById("detailAddToCart");
    if (addButton) addButton.addEventListener("click", () => addToCart({
      id:product.id,
      name:`${product.name} ${product.variety}`.trim(),
      image:product.image,
      price:product.price,
      unit:product.unit,
      producer:product.vendor,
      location:product.location,
      demo:true
    }));
  }

  async function renderListing() {
    if (!client) {
      container.innerHTML = '<section class="catalog-empty"><strong>Publicación no disponible</strong><p>Supabase no está configurado todavía.</p></section>';
      return;
    }
    try {
      const { data:listing, error } = await client.from("listings").select("*").eq("id", id).eq("status", "active").maybeSingle();
      if (error) throw error;
      if (!listing) {
        container.innerHTML = '<section class="catalog-empty"><strong>Publicación no encontrada</strong><p>Puede haber sido retirada o el enlace no es válido.</p></section>';
        return;
      }
      const { data:profile } = await client.from("public_profiles").select("id,full_name,role,organization_name,location").eq("id", listing.seller_id).maybeSingle();
      const { data:photos, error:photoError } = await client.from("listing_photos").select("id,image_url,sort_order").eq("listing_id", listing.id).order("sort_order");
      if (photoError) throw photoError;
      const user = await getSessionUser();
      let isFavorite = false;
      if (user) {
        const { data:favorite, error:favoriteError } = await client.from("favorites").select("listing_id").eq("user_id", user.id).eq("listing_id", listing.id).maybeSingle();
        if (favoriteError) throw favoriteError;
        isFavorite = Boolean(favorite);
      }
      document.title = `${listing.title} - AgroConecta`;
      const productPhotos = (photos || []).map(photo => window.AgroMedia.publicImageURL(photo.image_url, "listing-images")).filter(Boolean);
      if (!productPhotos.length) productPhotos.push("assets/images/products/hero-produce.jpg");
      container.innerHTML = `
        <nav class="breadcrumbs"><a href="pages/index.html">Inicio</a><span>/</span><a href="pages/catalog.html">Catálogo</a><span>/</span><span>${escapeHTML(listing.title)}</span></nav>
        <section class="detail-layout">
          <div class="detail-gallery detail-gallery-grid">${productPhotos.map((url, index) => `<img src="${escapeHTML(url)}" alt="${escapeHTML(listing.title)}${productPhotos.length > 1 ? `, foto ${index + 1}` : ""}" loading="${index ? "lazy" : "eager"}" />`).join("")}</div>
          <div class="detail-information">
            <span class="section-kicker">Publicación agrícola</span>
            <h1>${escapeHTML(listing.title)} <small>${escapeHTML(listing.variety || "")}</small></h1>
            <div class="detail-price">${listing.price == null ? "Precio por acordar" : `${window.AgroMedia.formatCOP(listing.price)} <span>/ ${escapeHTML(listing.unit || "unidad")}</span>`}</div>
            <dl class="detail-facts"><div><dt>Ubicación</dt><dd>${escapeHTML(listing.location)}</dd></div><div><dt>Disponibilidad</dt><dd>${escapeHTML(listing.availability)}</dd></div><div><dt>Vendedor</dt><dd>${profile ? `<a href="pages/perfil.html?id=${encodeURIComponent(profile.id)}">${escapeHTML(profile.full_name)}</a>` : "Perfil no disponible"}</dd></div></dl>
            <p class="detail-demo-copy">${escapeHTML(listing.description || "Sin descripción adicional.")}</p>
            <div class="detail-actions"><button type="button" id="listingFavorite">♡ Guardar favorito</button>${listing.price == null || listing.availability === "Agotado" || (listing.quantity != null && Number(listing.quantity) <= 0) ? "" : '<button type="button" id="listingAddToCart">Agregar al carrito</button>'}<button type="button" id="contactSeller">Contactar</button><button type="button" id="reportListingButton">Reportar</button></div>
            <p class="cart-add-status" data-cart-add-status role="status" aria-live="polite"></p>
            <form class="report-form" id="reportListingForm" hidden>
              <label>Motivo del reporte<select name="reason" required><option value="">Selecciona un motivo</option><option>Información engañosa</option><option>Producto no permitido</option><option>Precio o disponibilidad incorrectos</option><option>Comportamiento inapropiado</option><option>Otro</option></select></label>
              <label>Detalles<textarea name="details" maxlength="1000" rows="3" placeholder="Describe brevemente el problema"></textarea></label>
              <p class="auth-status" id="reportListingStatus" role="status" aria-live="polite"></p>
              <button type="submit">Enviar reporte</button>
            </form>
          </div>
        </section>`;
      const addButton = document.getElementById("listingAddToCart");
      if (addButton) addButton.addEventListener("click", () => addToCart({
        id:listing.id,
        name:listing.title,
        image:productPhotos[0],
        price:Number(listing.price),
        unit:listing.unit || "unidad",
        producer:profile?.organization_name || profile?.full_name || "Vendedor",
        location:listing.location,
        demo:false,
        sellerId:listing.seller_id
      }));
      const favoriteButton = document.getElementById("listingFavorite");
      favoriteButton.classList.toggle("active", isFavorite);
      favoriteButton.setAttribute("aria-pressed", String(isFavorite));
      favoriteButton.textContent = isFavorite ? "♥ Guardado" : "♡ Guardar favorito";
      favoriteButton.addEventListener("click", async event => {
        const button = event.currentTarget;
        button.disabled = true;
        try {
          const user = await getSessionUser();
          if (!user) { window.location.href = `${window.AgroRoutes.page("index.html")}?auth=login`; return; }
          const active = button.classList.contains("active");
          const response = active
            ? await client.from("favorites").delete().eq("user_id", user.id).eq("listing_id", listing.id)
            : await client.from("favorites").upsert({ user_id:user.id, listing_id:listing.id }, { onConflict:"user_id,listing_id", ignoreDuplicates:true });
          if (response.error) throw response.error;
          button.classList.toggle("active", !active);
          button.textContent = active ? "♡ Guardar favorito" : "♥ Guardado";
        } catch (error) {
          alert(`No se pudo actualizar el favorito: ${error.message}`);
        } finally {
          button.disabled = false;
        }
      });
      document.getElementById("contactSeller").addEventListener("click", async () => {
        try {
          const user = await getSessionUser();
          if (!user) { window.location.href = `${window.AgroRoutes.page("index.html")}?auth=login`; return; }
          if (user.id === listing.seller_id) { window.location.href = window.AgroRoutes.page("account.html"); return; }
          const existing = await client.from("conversations").select("id").eq("buyer_id", user.id).eq("seller_id", listing.seller_id).eq("listing_id", listing.id).maybeSingle();
          if (existing.error) throw existing.error;
          let conversationId = existing.data?.id;
          if (!conversationId) {
            const { data:conversation, error } = await client.from("conversations").insert({ buyer_id:user.id, seller_id:listing.seller_id, listing_id:listing.id }).select("id").single();
            if (error) throw error;
            conversationId = conversation.id;
          }
          window.location.href = window.AgroRoutes.page(`mensajes.html?conversation=${encodeURIComponent(conversationId)}`);
        } catch (error) {
          alert(`No se pudo iniciar la conversación: ${error.message}`);
        }
      });
      document.getElementById("reportListingButton").addEventListener("click", event => {
        const reportForm = document.getElementById("reportListingForm");
        reportForm.hidden = !reportForm.hidden;
        if (!reportForm.hidden) reportForm.elements.reason.focus();
        event.currentTarget.setAttribute("aria-expanded", String(!reportForm.hidden));
      });
      document.getElementById("reportListingForm").addEventListener("submit", async event => {
        event.preventDefault();
        const form = event.currentTarget;
        const reportStatus = document.getElementById("reportListingStatus");
        if (!form.reportValidity()) return;
        const submit = form.querySelector('[type="submit"]');
        submit.disabled = true;
        try {
          const user = await getSessionUser();
          if (!user) { window.location.href = `${window.AgroRoutes.page("index.html")}?auth=login`; return; }
          if (user.id === listing.seller_id) throw new Error("No puedes reportar tu propia publicación.");
          const { error } = await client.from("reports").insert({
            reporter_id:user.id,
            listing_id:listing.id,
            reason:form.elements.reason.value,
            details:form.elements.details.value.trim() || null
          });
          if (error) throw error;
          reportStatus.textContent = "Reporte enviado para revisión.";
          reportStatus.dataset.state = "success";
          form.reset();
          submit.disabled = true;
        } catch (error) {
          reportStatus.textContent = `No se pudo enviar el reporte: ${error.message}`;
          reportStatus.dataset.state = "error";
        } finally {
          if (!reportStatus.dataset.state || reportStatus.dataset.state !== "success") submit.disabled = false;
        }
      });
    } catch (error) {
      container.innerHTML = `<section class="catalog-empty"><strong>No se pudo cargar la publicación</strong><p>${escapeHTML(error.message)}</p></section>`;
    }
  }

  if (source === "listing") renderListing();
  else if (showDemoContent) renderDemo();
  else {
    container.innerHTML = '<section class="catalog-empty"><strong>Esta publicación de demostración no está disponible</strong><p>En el sitio público solo se muestran ofertas reales del catálogo.</p><a class="catalog-card-link" href="pages/catalog.html">Volver al catálogo</a></section>';
    document.title = "Publicación no disponible - AgroConecta";
  }
})();

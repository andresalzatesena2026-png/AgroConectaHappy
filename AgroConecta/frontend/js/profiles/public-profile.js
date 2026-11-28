(() => {
  const client = window.AgroConectaSupabase && window.AgroConectaSupabase.client;
  const container = document.getElementById("profilePage");
  const id = new URLSearchParams(window.location.search).get("id");
  const roleNames = { buyer:"Comprador", producer:"Productor agrícola", merchant:"Comerciante", seller:"Vendedor" };
  const escapeHTML = window.AgroMedia.escapeHTML;

  (async () => {
    if (!client || !id) {
      container.innerHTML = '<section class="catalog-empty"><strong>Perfil no disponible</strong><p>El perfil no existe o la conexión aún no está configurada.</p></section>';
      return;
    }
    try {
      const [profileResponse, listingsResponse] = await Promise.all([
        client.from("public_profiles").select("*").eq("id", id).maybeSingle(),
        client.from("listings").select("id,title,location,price,unit,availability,status,listing_photos(image_url,sort_order)").eq("seller_id", id).eq("status", "active").order("created_at", { ascending:false })
      ]);
      if (profileResponse.error) throw profileResponse.error;
      if (listingsResponse.error) throw listingsResponse.error;
      if (!profileResponse.data) {
        container.innerHTML = '<section class="catalog-empty"><strong>Perfil no encontrado</strong><p>Puede haber sido retirado o el enlace no es válido.</p></section>';
        return;
      }
      const profile = profileResponse.data;
      document.title = `${profile.full_name} - AgroConecta`;
      const avatarURL = window.AgroMedia.publicImageURL(profile.avatar_url, "profile-avatars") || "assets/logos/agroconecta-icon-192.png";
      const listings = listingsResponse.data || [];
      container.innerHTML = `
        <nav class="breadcrumbs"><a href="pages/index.html">Inicio</a><span>/</span><span>Perfil público</span></nav>
        <section class="public-profile">
          <aside class="public-profile-card"><img class="public-avatar" src="${escapeHTML(avatarURL)}" alt="${escapeHTML(profile.full_name)}" /><h1>${escapeHTML(profile.full_name)}</h1><strong>${roleNames[profile.role] || escapeHTML(profile.role)}</strong><p>${escapeHTML(profile.organization_name || "")}</p><p>${escapeHTML(profile.location || "Ubicación no indicada")}</p></aside>
          <div><h2>Publicaciones activas</h2><p>${escapeHTML(profile.description || "Este vendedor aún no agregó una descripción pública.")}</p><div class="catalog-product-grid">${listings.length ? listings.map(item => {
            const photo = (item.listing_photos || []).slice().sort((a, b) => a.sort_order - b.sort_order)[0];
            const imageURL = window.AgroMedia.publicImageURL(photo?.image_url, "listing-images") || "assets/images/products/hero-produce.jpg";
            return `<article class="catalog-card"><div class="catalog-card-image"><img src="${escapeHTML(imageURL)}" alt="${escapeHTML(item.title)}" loading="lazy" /></div><div class="catalog-card-body"><h2>${escapeHTML(item.title)}</h2><p>${escapeHTML(item.location)} · ${escapeHTML(item.availability)}</p><div class="catalog-card-bottom"><div class="catalog-price">${item.price == null ? "Precio por acordar" : `${window.AgroMedia.formatCOP(item.price)} <span>/ ${escapeHTML(item.unit || "")}</span>`}</div><a class="catalog-card-link" href="pages/producto.html?source=listing&id=${encodeURIComponent(item.id)}">Ver detalle</a></div></div></article>`;
          }).join("") : '<div class="catalog-empty"><strong>Sin publicaciones activas</strong></div>'}</div></div>
        </section>`;
    } catch (error) {
      container.innerHTML = `<section class="catalog-empty"><strong>No se pudo cargar el perfil</strong><p>${escapeHTML(error.message)}</p></section>`;
    }
  })();
})();

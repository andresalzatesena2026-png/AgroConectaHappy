(() => {
  const data = window.AgroConectaCatalog;
  const grid = document.getElementById("favoritesGrid");
  const notice = document.getElementById("favoritesNotice");
  const client = window.AgroConectaSupabase && window.AgroConectaSupabase.client;
  const escapeHTML = window.AgroMedia.escapeHTML;
  let currentUser = null;
  let listingFavorites = [];

  function setNotice(message, state) {
    notice.textContent = message;
    if (state) notice.dataset.state = state;
    else delete notice.dataset.state;
  }

  function readDemoFavorites() {
    try {
      const saved = JSON.parse(localStorage.getItem("agroconecta-favorites") || "[]");
      return Array.isArray(saved) ? saved : [];
    } catch (error) {
      setNotice("No se pudieron leer los favoritos guardados en este navegador.", "error");
      return [];
    }
  }

  function renderProducts() {
    const savedIds = readDemoFavorites();
    const demoProducts = data.products.filter(product => savedIds.includes(product.id)).map(product => ({
      id:product.id,
      title:`${product.name} ${product.variety}`,
      variety:product.variety,
      price:product.price,
      unit:product.unit,
      image:product.image,
      demo:true
    }));
    const products = [...demoProducts, ...listingFavorites];

    if (!products.length) {
      grid.innerHTML = '<div class="catalog-empty"><strong>Aún no tienes favoritos</strong><p>Explora el catálogo y guarda las publicaciones que te interesen.</p><a class="catalog-card-link" href="pages/catalog.html">Explorar catálogo</a></div>';
      return;
    }
    grid.innerHTML = products.map(product => `
      <article class="catalog-card">
        <div class="catalog-card-image"><img src="${escapeHTML(product.image)}" alt="${escapeHTML(product.title)}" loading="lazy" decoding="async" />${product.demo ? '<span class="catalog-card-demo">DEMO</span>' : ""}</div>
        <div class="catalog-card-body">
          <h2>${escapeHTML(product.title)}</h2>
          <span class="catalog-card-variety">${escapeHTML(product.variety || "")}</span>
          <div class="catalog-card-bottom">
            <div class="catalog-price">${product.price == null ? "Precio por acordar" : `${window.AgroMedia.formatCOP(product.price)} <span>/ ${escapeHTML(product.unit || "unidad")}</span>`}</div>
            <a class="catalog-card-link" href="${product.demo ? `pages/producto.html?id=${encodeURIComponent(product.id)}` : `pages/producto.html?source=listing&id=${encodeURIComponent(product.id)}`}">Ver detalle</a>
          </div>
          <button class="favorite-remove" type="button" ${product.demo ? `data-remove-demo="${escapeHTML(product.id)}"` : `data-remove-listing="${escapeHTML(product.id)}"`}>Quitar favorito</button>
        </div>
      </article>
    `).join("");
  }

  async function load() {
    listingFavorites = [];
    if (!client) {
      setNotice("Los favoritos DEMO se guardan en este navegador. Configura Supabase para sincronizar publicaciones reales.", "error");
      renderProducts();
      return;
    }
    try {
      const { data:sessionData, error:sessionError } = await client.auth.getSession();
      if (sessionError) throw sessionError;
      currentUser = sessionData.session?.user || null;
      if (!currentUser) {
        setNotice("Inicia sesión para ver los favoritos de publicaciones reales.", "info");
        renderProducts();
        return;
      }
      const { data:favorites, error } = await client
        .from("favorites")
        .select("listing_id,listings(id,title,variety,price,unit,status,listing_photos(image_url,sort_order))")
        .eq("user_id", currentUser.id);
      if (error) throw error;
      listingFavorites = (favorites || []).flatMap(favorite => {
        const listing = favorite.listings;
        if (!listing || listing.status !== "active") return [];
        const firstPhoto = (listing.listing_photos || []).slice().sort((a, b) => a.sort_order - b.sort_order)[0];
        const image = window.AgroMedia.publicImageURL(firstPhoto?.image_url, "listing-images") || "assets/images/products/hero-produce.jpg";
        return [{
          id:listing.id,
          title:listing.title,
          variety:listing.variety,
          price:listing.price,
          unit:listing.unit,
          image,
          demo:false
        }];
      });
      setNotice("Los favoritos DEMO se guardan en este navegador; los favoritos publicados se sincronizan con tu cuenta.");
    } catch (error) {
      setNotice(`No se pudieron sincronizar los favoritos: ${error.message}`, "error");
    }
    renderProducts();
  }

  grid.addEventListener("click", async event => {
    const demoButton = event.target.closest("[data-remove-demo]");
    const listingButton = event.target.closest("[data-remove-listing]");
    try {
      if (demoButton) {
        const next = readDemoFavorites().filter(id => id !== demoButton.dataset.removeDemo);
        localStorage.setItem("agroconecta-favorites", JSON.stringify(next));
        renderProducts();
        return;
      }
      if (listingButton) {
        if (!currentUser) throw new Error("Inicia sesión para modificar favoritos publicados.");
        listingButton.disabled = true;
        const { error } = await client.from("favorites").delete().eq("user_id", currentUser.id).eq("listing_id", listingButton.dataset.removeListing);
        if (error) throw error;
        listingFavorites = listingFavorites.filter(item => item.id !== listingButton.dataset.removeListing);
        renderProducts();
      }
    } catch (error) {
      setNotice(`No se pudo quitar el favorito: ${error.message}`, "error");
      if (listingButton) listingButton.disabled = false;
    }
  });

  load();
})();

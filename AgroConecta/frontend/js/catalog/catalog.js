(() => {
  const data = window.AgroConectaCatalog;
  const params = new URLSearchParams(window.location.search);
  const state = {
    category: params.get("category") || "",
    subcategory: params.get("subcategory") || "",
    search: params.get("q") || ""
  };

  const categoryFilter = document.getElementById("categoryFilter");
  const subcategoryFilter = document.getElementById("subcategoryFilter");
  const locationFilter = document.getElementById("locationFilter");
  const vendorFilter = document.getElementById("vendorFilter");
  const searchInput = document.getElementById("catalogSearch");
  const sortFilter = document.getElementById("sortFilter");
  const grid = document.getElementById("catalogGrid");
  const categoryHero = document.querySelector(".catalog-hero");
  const categoryHeroImage = document.getElementById("catalogCategoryImage");
  const demoNote = document.querySelector(".demo-note");
  const cartStatus = document.getElementById("catalogCartStatus");
  const client = window.AgroConectaSupabase && window.AgroConectaSupabase.client;
  const escapeHTML = window.AgroMedia.escapeHTML;
  const showDemoContent = ["localhost", "127.0.0.1"].includes(window.location.hostname);
  const defaultCatalogDescription = "Encuentra frutas, verduras, tubérculos, leguminosas y granos en un solo lugar.";
  let realListings = [];
  let realFavoriteIds = new Set();
  let visibleProducts = [];

  function setCatalogNotice(message) {
    demoNote.textContent = message;
    demoNote.hidden = false;
  }

  function readDemoFavorites() {
    try {
      const saved = JSON.parse(localStorage.getItem("agroconecta-favorites") || "[]");
      return Array.isArray(saved) ? saved : [];
    } catch (error) {
      setCatalogNotice("No se pudieron leer los favoritos DEMO guardados en este navegador.");
      return [];
    }
  }

  function categoryName(id) {
    return data.categories.find(category => category.id === id)?.name || "";
  }

  function populateCategories() {
    categoryFilter.innerHTML = `<option value="">Todas</option>${data.categories.map(category =>
      `<option value="${category.id}">${category.name}</option>`
    ).join("")}`;
    categoryFilter.value = state.category;
  }

  function populateSubcategories() {
    const category = data.categories.find(item => item.id === categoryFilter.value);
    subcategoryFilter.innerHTML = `<option value="">Todas</option>${(category?.subcategories || []).map(value =>
      `<option value="${value}">${value}</option>`
    ).join("")}`;
    subcategoryFilter.value = state.subcategory;
  }

  function updateCategoryHero() {
    const category = data.categories.find(item => item.id === categoryFilter.value);
    if (category) {
      categoryHero.classList.add("has-category");
      categoryHeroImage.src = category.image;
      categoryHeroImage.alt = `Productos de la categoría ${category.name}`;
      document.getElementById("catalogTitle").textContent = category.name;
      document.getElementById("catalogDescription").textContent = category.description;
      document.getElementById("breadcrumbCurrent").textContent = category.name;
      document.title = `${category.name} agrícolas - AgroConecta`;
      document.querySelector('meta[name="description"]').content = category.description;
      return;
    }

    categoryHero.classList.remove("has-category");
    categoryHeroImage.removeAttribute("src");
    categoryHeroImage.alt = "";
    document.getElementById("catalogTitle").textContent = "Explora productos del campo";
    document.getElementById("catalogDescription").textContent = defaultCatalogDescription;
    document.getElementById("breadcrumbCurrent").textContent = "Catálogo";
    document.title = "Catálogo agrícola - AgroConecta";
    document.querySelector('meta[name="description"]').content = "Explora productos agrícolas de origen vegetal y encuentra publicaciones por categoría, precio y ubicación.";
  }

  async function loadRealListings() {
    if (!client) {
      if (!showDemoContent) setCatalogNotice("El catálogo no está disponible porque falta configurar Supabase.");
      return;
    }
    try {
      const { data:listings, error } = await client
        .from("listings")
        .select("id,title,variety,category_id,subcategory_id,subcategories(name),listing_photos(image_url,sort_order),location,price,unit,availability,quantity,status,seller_id")
        .eq("status", "active")
        .order("created_at", { ascending:false });
      if (error) throw error;
      if (!listings?.length) {
        applyCatalog();
        return;
      }
      const sellerIds = [...new Set(listings.map(item => item.seller_id))];
      const { data:profiles } = await client.from("public_profiles").select("id,full_name,role,organization_name").in("id", sellerIds);
      const profileMap = new Map((profiles || []).map(profile => [profile.id, profile]));
      realListings = listings.map(listing => {
        const profile = profileMap.get(listing.seller_id);
        const firstPhoto = (listing.listing_photos || []).slice().sort((a, b) => a.sort_order - b.sort_order)[0];
        return {
          id:listing.id,
          name:listing.title,
          variety:listing.variety || "Sin variedad indicada",
          category:listing.category_id,
          subcategory:listing.subcategories?.name || "",
          location:listing.location,
          price:listing.price == null ? null : Number(listing.price),
          unit:listing.unit || "unidad",
          image:window.AgroMedia.publicImageURL(firstPhoto?.image_url, "listing-images") || "assets/images/products/hero-produce.jpg",
          vendor:profile?.organization_name || profile?.full_name || "Vendedor",
          vendorType:profile?.role === "producer" ? "Productor" : profile?.role === "merchant" ? "Comerciante" : "Vendedor",
          sellerId:listing.seller_id,
          availability:listing.availability,
          quantity:listing.quantity == null ? null : Number(listing.quantity),
          demo:false
        };
      });
      try {
        const { data:sessionData, error:sessionError } = await client.auth.getSession();
        if (sessionError) throw sessionError;
        const user = sessionData.session?.user;
        if (user) {
          const { data:favorites, error:favoriteError } = await client.from("favorites").select("listing_id").eq("user_id", user.id);
          if (favoriteError) throw favoriteError;
          realFavoriteIds = new Set((favorites || []).map(favorite => favorite.listing_id));
        }
      } catch (error) {
        setCatalogNotice(`No se pudieron sincronizar tus favoritos: ${error.message}`);
      }
      applyCatalog();
    } catch (error) {
      setCatalogNotice(`No se pudieron cargar las publicaciones reales: ${error.message}`);
    }
  }

  function applyCatalog() {
    const term = searchInput.value.trim().toLocaleLowerCase("es");
    const minValue = document.getElementById("minPrice").value;
    const maxValue = document.getElementById("maxPrice").value;
    const min = minValue === "" ? 0 : Number(minValue);
    const max = maxValue === "" ? Infinity : Number(maxValue);
    let items = [...(showDemoContent ? data.products : []), ...realListings].filter(product => {
      if (categoryFilter.value && product.category !== categoryFilter.value) return false;
      if (subcategoryFilter.value && product.subcategory !== subcategoryFilter.value) return false;
      if (vendorFilter.value && product.vendorType !== vendorFilter.value) return false;
      if (locationFilter.value && !product.location.toLocaleLowerCase("es").includes(locationFilter.value.trim().toLocaleLowerCase("es"))) return false;
      if (product.price != null && (product.price < min || product.price > max)) return false;
      if (term && ![product.name, product.variety, product.category, product.subcategory, product.location, product.vendor].join(" ").toLocaleLowerCase("es").includes(term)) return false;
      return true;
    });

    if (sortFilter.value === "low") items.sort((a, b) => (a.price ?? Infinity) - (b.price ?? Infinity));
    if (sortFilter.value === "high") items.sort((a, b) => (b.price ?? -Infinity) - (a.price ?? -Infinity));
    visibleProducts = items;

    document.getElementById("resultCount").textContent = `${items.length} ${items.length === 1 ? "publicación" : "publicaciones"}`;
    document.getElementById("activeCategory").textContent = categoryName(categoryFilter.value) || "Todas las categorías";

    if (!items.length) {
      const noPublishedListings = !showDemoContent && realListings.length === 0;
      grid.innerHTML = noPublishedListings
        ? `<div class="catalog-empty"><strong>Aún no hay publicaciones agrícolas disponibles</strong><p>Cuando los productores publiquen sus cosechas, aparecerán aquí.</p></div>`
        : `<div class="catalog-empty"><strong>No encontramos publicaciones con estos filtros</strong><p>Prueba con otra categoría, ubicación o término de búsqueda.</p></div>`;
      return;
    }

    grid.innerHTML = items.map(product => `
      <article class="catalog-card">
        <div class="catalog-card-image">
          <img src="${product.image}" alt="${escapeHTML(product.name)} ${escapeHTML(product.variety)}" loading="lazy" decoding="async" />
          ${product.demo ? '<span class="catalog-card-demo">DEMO</span>' : ""}
          <button class="favorite-toggle" type="button" data-favorite="${escapeHTML(product.id)}" aria-label="Guardar ${escapeHTML(product.name)} ${escapeHTML(product.variety)}">♡</button>
        </div>
        <div class="catalog-card-body">
          <div class="catalog-card-meta"><span>${escapeHTML(categoryName(product.category))}</span><span>${escapeHTML(product.location)}</span></div>
          <h2>${escapeHTML(product.name)}</h2>
          <span class="catalog-card-variety">Variedad: ${escapeHTML(product.variety)}</span>
          <div class="catalog-card-vendor">${escapeHTML(product.vendorType)}: <strong>${escapeHTML(product.vendor)}</strong></div>
          <div class="catalog-card-bottom">
            <div class="catalog-price">${product.price == null ? "Precio por acordar" : `${window.AgroMedia.formatCOP(product.price)} <span>/ ${escapeHTML(product.unit)}</span>`}</div>
          </div>
          <div class="catalog-card-actions">
            ${product.price == null || product.availability === "Agotado" || (product.quantity != null && product.quantity <= 0)
              ? `<a class="catalog-card-link catalog-card-link-wide" href="pages/producto.html?${product.demo ? "id" : "source=listing&id"}=${encodeURIComponent(product.id)}">${product.availability === "Agotado" || product.quantity === 0 ? "Agotado · consultar" : "Consultar precio"}</a>`
              : `<button class="catalog-add-button" type="button" data-add-to-cart="${escapeHTML(product.id)}">Agregar al carrito</button><a class="catalog-card-link" href="pages/producto.html?${product.demo ? "id" : "source=listing&id"}=${encodeURIComponent(product.id)}">Ver detalle</a>`}
          </div>
        </div>
      </article>
    `).join("");
      const storedFavorites = readDemoFavorites();
      grid.querySelectorAll("[data-favorite]").forEach(button => {
        const isFavorite = storedFavorites.includes(button.dataset.favorite) || realFavoriteIds.has(button.dataset.favorite);
        if (isFavorite) {
          button.classList.add("active");
          button.textContent = "♥";
          button.setAttribute("aria-pressed", "true");
        }
      });
  }

  populateCategories();
  populateSubcategories();
  searchInput.value = state.search;

  updateCategoryHero();

  [categoryFilter, subcategoryFilter, locationFilter, vendorFilter, sortFilter].forEach(element => {
    element.addEventListener("change", () => {
      if (element === categoryFilter) {
        subcategoryFilter.value = "";
        populateSubcategories();
        updateCategoryHero();
      }
      applyCatalog();
    });
  });
  [locationFilter, searchInput, document.getElementById("minPrice"), document.getElementById("maxPrice")].forEach(element => {
    element.addEventListener("input", applyCatalog);
  });

  document.getElementById("clearFilters").addEventListener("click", () => {
    categoryFilter.value = "";
    subcategoryFilter.innerHTML = '<option value="">Todas</option>';
    locationFilter.value = "";
    vendorFilter.value = "";
    searchInput.value = "";
    document.getElementById("minPrice").value = "";
    document.getElementById("maxPrice").value = "";
    sortFilter.value = "recent";
    updateCategoryHero();
    applyCatalog();
  });

  demoNote.hidden = !showDemoContent;
  grid.addEventListener("click", async event => {
    const addButton = event.target.closest("[data-add-to-cart]");
    if (addButton) {
      const product = visibleProducts.find(item => item.id === addButton.dataset.addToCart);
      if (!product) return;
      addButton.disabled = true;
      try {
        window.AgroCart.add({
          id:product.id,
          name:[product.name, product.variety].filter(Boolean).join(" "),
          image:product.image,
          price:product.price,
          unit:product.unit,
          producer:product.vendor,
          location:product.location,
          demo:product.demo,
          sellerId:product.sellerId
        });
        cartStatus.textContent = `${product.name} se agregó al carrito.`;
        cartStatus.dataset.state = "success";
      } catch (error) {
        cartStatus.textContent = error.message;
        cartStatus.dataset.state = "error";
      } finally {
        addButton.disabled = false;
      }
      return;
    }
    const button = event.target.closest("[data-favorite]");
    if (!button) return;
    const id = button.dataset.favorite;
    const active = button.classList.contains("active");
    const product = realListings.find(item => item.id === id);
    button.disabled = true;
    try {
      if (!product) {
        const favorites = readDemoFavorites();
        const next = active ? favorites.filter(value => value !== id) : [...new Set([...favorites, id])];
        localStorage.setItem("agroconecta-favorites", JSON.stringify(next));
      } else {
        if (!client) throw new Error("La conexión con Supabase no está configurada.");
        const { data:sessionData, error:sessionError } = await client.auth.getSession();
        if (sessionError) throw sessionError;
        const user = sessionData.session?.user;
        if (!user) {
          window.location.href = `${window.AgroRoutes.page("index.html")}?auth=login`;
          return;
        }
        const response = active
          ? await client.from("favorites").delete().eq("user_id", user.id).eq("listing_id", id)
          : await client.from("favorites").upsert({ user_id:user.id, listing_id:id }, { onConflict:"user_id,listing_id", ignoreDuplicates:true });
        if (response.error) throw response.error;
        if (active) realFavoriteIds.delete(id);
        else realFavoriteIds.add(id);
      }
      button.classList.toggle("active", !active);
      button.textContent = active ? "♡" : "♥";
      button.setAttribute("aria-pressed", String(!active));
    } catch (error) {
      setCatalogNotice(`No se pudo actualizar el favorito: ${error.message}`);
    } finally {
      button.disabled = false;
    }
  });

  applyCatalog();
  loadRealListings();
})();

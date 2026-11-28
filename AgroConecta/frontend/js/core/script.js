const categories = [
  { id:"frutas", name:"Frutas", image:"assets/images/products/mango.jpg" },
  { id:"verduras", name:"Verduras y hortalizas", image:"assets/images/products/lettuce.jpg" },
  { id:"tuberculos", name:"Tubérculos y raíces", image:"assets/images/products/potato.jpg" },
  { id:"leguminosas", name:"Legumbres", image:"assets/images/products/chickpeas.jpg" },
  { id:"granos", name:"Granos y cereales", image:"assets/images/products/corn.jpg" },
  { id:"hierbas", name:"Hierbas aromáticas", image:"assets/images/products/coriander-leaves.jpg" }
];

const products = [
  { id:"demo-tomate", name:"Tomate chonto", category:"Verduras y hortalizas", image:"assets/images/products/tomato-chonto.jpg", producer:"Huerta La Montaña", location:"Sopó, Cundinamarca", price:8500, unit:"kg", badge:"Cosecha local" },
  { id:"demo-aguacate", name:"Aguacate Hass", category:"Frutas", image:"assets/images/products/avocado-hass.jpg", producer:"Finca El Arrayán", location:"Fredonia, Antioquia", price:6800, unit:"kg", badge:"De temporada" },
  { id:"demo-zanahoria", name:"Zanahoria fresca", category:"Verduras y hortalizas", image:"assets/images/products/carrot.jpg", producer:"Cooperativa Tierra Viva", location:"Tunja, Boyacá", price:4200, unit:"kg", badge:"Cosecha local" },
  { id:"demo-pina", name:"Piña golden", category:"Frutas", image:"assets/images/products/pineapple.jpg", producer:"Cultivos La Esperanza", location:"Lebrija, Santander", price:7200, unit:"unidad", badge:"De temporada" },
  { id:"demo-papa", name:"Papa criolla", category:"Tubérculos y raíces", image:"assets/images/products/potato.jpg", producer:"Finca Tierra Alta", location:"Villa de Leyva, Boyacá", price:5200, unit:"kg", badge:"Cosecha local" },
  { id:"demo-mango", name:"Mango Tommy", category:"Frutas", image:"assets/images/products/mango.jpg", producer:"Asociación Frutos del Sol", location:"Tocaima, Cundinamarca", price:5600, unit:"kg", badge:"De temporada" },
  { id:"demo-garbanzo", name:"Garbanzo seco", category:"Legumbres", image:"assets/images/products/chickpeas.jpg", producer:"Productores del Oriente", location:"Marinilla, Antioquia", price:9800, unit:"kg", badge:"Grano seco" },
  { id:"demo-maiz", name:"Maíz amarillo", category:"Granos y cereales", image:"assets/images/products/corn.jpg", producer:"AgroCampo del Valle", location:"Palmira, Valle del Cauca", price:3900, unit:"kg", badge:"Cosecha local" },
  { id:"demo-fresa", name:"Fresa fresca", category:"Frutas", image:"assets/images/products/strawberries.jpg", producer:"Huerta Fresal", location:"Guasca, Cundinamarca", price:9200, unit:"bandeja", badge:"De temporada" },
  { id:"demo-papa-sabanera", name:"Papa sabanera", category:"Tubérculos y raíces", image:"assets/images/products/potato-sabanera.jpg", producer:"Finca El Recuerdo", location:"Cereté, Córdoba", price:3600, unit:"kg", badge:"Cosecha local" },
  { id:"demo-yuca", name:"Yuca", category:"Tubérculos y raíces", image:"assets/images/products/cassava.jpg", producer:"Finca El Recuerdo", location:"Cereté, Córdoba", price:3200, unit:"kg", badge:"Cosecha local" },
  { id:"demo-naranja", name:"Naranja Valencia", category:"Frutas", image:"assets/images/products/oranges.jpg", producer:"Frutales del Tequendama", location:"La Mesa, Cundinamarca", price:4100, unit:"kg", badge:"De temporada" },
  { id:"demo-lechuga", name:"Lechuga fresca", category:"Verduras y hortalizas", image:"assets/images/products/lettuce.jpg", producer:"Huerta Verde", location:"Mosquera, Cundinamarca", price:3300, unit:"unidad", badge:"Cosecha local" },
  { id:"demo-frijol", name:"Fríjol cargamanto", category:"Legumbres", image:"assets/images/products/kidney-beans.jpg", producer:"Asociación Semillas Andinas", location:"La Ceja, Antioquia", price:9200, unit:"kg", badge:"Grano seco" },
  { id:"demo-arroz", name:"Arroz integral", category:"Granos y cereales", image:"assets/images/products/rice-grains.jpg", producer:"Productores del Tolima", location:"Espinal, Tolima", price:5600, unit:"kg", badge:"Cosecha local" },
  { id:"demo-cilantro", name:"Cilantro fresco", category:"Hierbas aromáticas", image:"assets/images/products/coriander-leaves.jpg", producer:"Huerta Aromas", location:"Cota, Cundinamarca", price:2500, unit:"manojo", badge:"Recién cortada" },
  { id:"demo-hierbabuena", name:"Hierbabuena", category:"Hierbas aromáticas", image:"assets/images/products/mint.jpg", producer:"Huerta Aromas", location:"La Calera, Cundinamarca", price:2800, unit:"manojo", badge:"Recién cortada" }
];

const categoryGrid = document.getElementById("categoryGrid");
const productGrid = document.getElementById("productGrid");
const detailOverlay = document.getElementById("detailOverlay");
const productDetail = document.getElementById("productDetail");
const catalogNote = document.querySelector(".catalog-note");
const showDemoContent = ["localhost", "127.0.0.1"].includes(window.location.hostname);
const escapeHTML = window.AgroMedia.escapeHTML;
let cart = new Map();
let featuredListings = [];
document.getElementById("copyrightYear").textContent = new Date().getFullYear();

function renderCategories() {
  categoryGrid.innerHTML = categories.map(item => `
    <a class="category-item" href="pages/catalog.html?category=${item.id}">
      <img class="category-photo" src="${item.image}" alt="" loading="lazy" decoding="async" />
      <span>${item.name}</span>
    </a>
  `).join("");
}

function renderProducts(items = showDemoContent ? products.slice(0, 4) : []) {
  if (!items.length) {
    productGrid.innerHTML = `
      <div class="empty-products">
        <img src="assets/images/how-it-works/productor-cafetero-cauca.jpg" alt="Agricultor trabajando en un cultivo colombiano" loading="lazy" decoding="async" />
        <div class="empty-products-copy">
          <span class="section-kicker">Cosechas de Colombia</span>
          <strong>Estamos preparando este espacio para nuevas publicaciones.</strong>
          <p>Explora las categorías o vuelve pronto para conocer productos ofrecidos directamente por agricultores y vendedores.</p>
          <div class="empty-products-actions">
            <a class="empty-products-link" href="pages/catalog.html">Explorar categorías <span aria-hidden="true">→</span></a>
            <a class="empty-products-secondary" href="pages/index.html#vender">Publicar una cosecha</a>
          </div>
        </div>
      </div>
    `;
    catalogNote.hidden = true;
    return;
  }

  catalogNote.hidden = !showDemoContent;
  const savedFavorites = readDemoFavorites();
  productGrid.innerHTML = items.map(product => `
    <article class="product-card">
      <div class="product-image">
        ${product.isListing ? "" : `<span class="product-badge">${escapeHTML(product.badge)}</span>`}
        ${product.isListing ? "" : `<button class="favorite${savedFavorites.includes(product.id) ? " active" : ""}" aria-label="Guardar ${escapeHTML(product.name)}" aria-pressed="${savedFavorites.includes(product.id)}" data-favorite="${escapeHTML(product.id)}">${savedFavorites.includes(product.id) ? "♥" : "♡"}</button>`}
        <img class="product-photo" src="${escapeHTML(product.image)}" alt="${escapeHTML(product.name)}, producto agrícola vegetal" loading="lazy" decoding="async" />
      </div>
      <div class="product-info">
        <div class="product-meta"><span>${escapeHTML(product.category)}</span><span>${escapeHTML(product.location.split(",")[0])}</span></div>
        <h3>${escapeHTML(product.name)}</h3>
        <div class="producer">Publicado por <strong>${escapeHTML(product.producer)}</strong></div>
        <div class="product-bottom">
          <div class="price">${product.price == null ? "Precio por acordar" : `${window.AgroMedia.formatCOP(product.price)} <span>/ ${escapeHTML(product.unit || "unidad")}</span>`}</div>
          ${product.price == null || product.availability === "Agotado" || (product.quantity != null && product.quantity <= 0)
            ? `<span class="product-stock-note">${product.availability === "Agotado" || product.quantity === 0 ? "Agotado" : "Consultar precio"}</span>`
            : `<button class="add-btn" type="button" aria-label="Agregar ${escapeHTML(product.name)} al carrito" data-add="${escapeHTML(product.id)}">+</button>`}
        </div>
        ${product.isListing
          ? `<a class="detail-btn product-live-link" href="pages/producto.html?source=listing&id=${encodeURIComponent(product.id)}">Ver publicación</a>`
          : `<button class="detail-btn" type="button" data-details="${escapeHTML(product.id)}">Ver detalle</button>`}
      </div>
    </article>
  `).join("");
}

async function loadFeaturedListings() {
  const service = window.AgroConectaSupabase;
  const client = service && service.client;
  if (!client) {
    catalogNote.textContent = service?.errorMessage || "Las publicaciones reales estarán disponibles cuando se configure Supabase.";
    catalogNote.hidden = false;
    renderProducts([]);
    catalogNote.hidden = false;
    return;
  }

  try {
    const { data:listings, error } = await client
      .from("listings")
      .select("id,title,category_id,listing_photos(image_url,sort_order),location,price,unit,seller_id,availability,quantity")
      .eq("status", "active")
      .order("created_at", { ascending:false })
      .limit(4);
    if (error) throw error;

    if (!listings?.length) {
      renderProducts([]);
      return;
    }

    const sellerIds = [...new Set(listings.map(listing => listing.seller_id))];
    const { data:profiles, error:profileError } = await client
      .from("public_profiles")
      .select("id,full_name,organization_name")
      .in("id", sellerIds);
    if (profileError) throw profileError;

    const profileMap = new Map((profiles || []).map(profile => [profile.id, profile]));
    featuredListings = listings.map(listing => {
      const profile = profileMap.get(listing.seller_id);
      const photo = (listing.listing_photos || []).slice().sort((a, b) => a.sort_order - b.sort_order)[0];
      return {
        id:listing.id,
        name:listing.title,
        category:categories.find(category => category.id === listing.category_id)?.name || "Producto agrícola",
        image:window.AgroMedia.publicImageURL(photo?.image_url, "listing-images") || "assets/images/products/hero-produce.jpg",
        producer:profile?.organization_name || profile?.full_name || "Productor",
        location:listing.location,
        price:listing.price == null ? null : Number(listing.price),
        unit:listing.unit || "unidad",
        availability:listing.availability,
        quantity:listing.quantity == null ? null : Number(listing.quantity),
        sellerId:listing.seller_id,
        demo:false,
        isListing:true
      };
    });
    renderProducts(featuredListings);
  } catch (error) {
    renderProducts([]);
    catalogNote.textContent = `No se pudieron cargar las publicaciones: ${error.message}`;
    catalogNote.hidden = false;
  }
}

function updateCart() {
  const items = [...cart.values()];
  const count = items.reduce((sum, item) => sum + item.quantity, 0);
  const container = document.getElementById("cartItems");

  if (!items.length) {
    container.innerHTML = `
      <div class="cart-empty-state">
        <img src="assets/images/products/hero-produce.jpg" alt="" loading="lazy" decoding="async" />
        <span class="section-kicker">Tu lista de compra</span>
        <strong>Empieza con algo fresco</strong>
        <p>Agrega productos del campo para tenerlos a mano mientras revisas el catálogo.</p>
        <a class="cart-empty-link" href="pages/catalog.html">Explorar productos <span aria-hidden="true">→</span></a>
      </div>
    `;
  } else {
    container.innerHTML = items.map(item => `
      <div class="cart-item">
        <div class="cart-thumb"><img src="${escapeHTML(item.image)}" alt="" loading="lazy" /></div>
        <div><h4>${escapeHTML(item.name)}</h4><span>${window.AgroMedia.formatCOP(item.price)} / ${escapeHTML(item.unit)}</span><div class="cart-quantity-control"><button type="button" data-quantity="-1" data-id="${escapeHTML(item.id)}" aria-label="Reducir cantidad">−</button><span>${item.quantity}</span><button type="button" data-quantity="1" data-id="${escapeHTML(item.id)}" aria-label="Aumentar cantidad">+</button></div></div>
        <button class="remove-item" aria-label="Eliminar ${escapeHTML(item.name)}" data-remove="${escapeHTML(item.id)}">×</button>
      </div>
    `).join("");
  }

  const total = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const cartCount = document.getElementById("cartCount");
  cartCount.textContent = count > 99 ? "99+" : String(count);
  cartCount.hidden = count === 0;
  window.AgroCart.refreshBadge();
  document.getElementById("cartButton").classList.toggle("has-items", count > 0);
  document.getElementById("cartButton").setAttribute("aria-label", count ? `Abrir carrito, ${count} productos` : "Abrir carrito, vacío");
  document.getElementById("cartTotal").textContent = window.AgroMedia.formatCOP(total);
}

function addToCart(product) {
  try {
    window.AgroCart.add({
      ...product,
      demo:product.demo === true || !product.isListing,
      producer:product.producer,
      sellerId:product.sellerId
    });
    cart = new Map(window.AgroCart.list().map(item => [item.id, item]));
    updateCart();
    showToast(`${product.name} agregado al carrito`);
  } catch (error) {
    showToast(error.message);
  }
}

function openProductDetails(product) {
  productDetail.innerHTML = `
    <img class="detail-photo" src="${product.image}" alt="${product.name}, producto agrícola vegetal" />
    <div class="detail-copy">
      <span class="section-kicker">Publicación de demostración</span>
      <h2 id="detailTitle">${product.name}</h2>
      <p class="detail-category">${product.category}</p>
      <dl class="detail-facts">
        <div><dt>Productor</dt><dd>${product.producer}</dd></div>
        <div><dt>Ubicación</dt><dd>${product.location}</dd></div>
        <div><dt>Precio ilustrativo</dt><dd>${window.AgroMedia.formatCOP(product.price)} / ${product.unit}</dd></div>
        <div><dt>Publicación</dt><dd>${product.badge}</dd></div>
      </dl>
      <p class="detail-note">Datos y precios de demostración. Esta publicación no representa una oferta real y no permite contactar al vendedor.</p>
      <button class="detail-add" type="button" data-detail-add="${product.id}">Agregar al carrito de muestra</button>
    </div>
  `;
  detailOverlay.classList.add("open");
  detailOverlay.setAttribute("aria-hidden", "false");
  document.body.classList.add("modal-open");
  document.getElementById("closeDetails").focus();
}

function closeProductDetails() {
  detailOverlay.classList.remove("open");
  detailOverlay.setAttribute("aria-hidden", "true");
  document.body.classList.remove("modal-open");
}

function openCart() {
  document.getElementById("cartDrawer").classList.add("open");
  document.getElementById("drawerOverlay").classList.add("open");
  document.getElementById("cartDrawer").setAttribute("aria-hidden","false");
}

function closeCart() {
  document.getElementById("cartDrawer").classList.remove("open");
  document.getElementById("drawerOverlay").classList.remove("open");
  document.getElementById("cartDrawer").setAttribute("aria-hidden","true");
}

let toastTimer;
function showToast(message) {
  const toast = document.getElementById("toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 3000);
}

function readDemoFavorites() {
  try {
    const saved = JSON.parse(localStorage.getItem("agroconecta-favorites") || "[]");
    return Array.isArray(saved) ? saved : [];
  } catch (error) {
    console.warn("No se pudieron leer los favoritos DEMO guardados.", error);
    return [];
  }
}

try {
  cart = new Map(window.AgroCart.list().map(item => [item.id, item]));
} catch (error) {
  catalogNote.textContent = error.message;
  catalogNote.hidden = false;
}

renderCategories();
renderProducts();
updateCart();
if (!showDemoContent) loadFeaturedListings();

productGrid.addEventListener("click", event => {
  const detailButton = event.target.closest("[data-details]");
  if (detailButton) {
    const product = products.find(item => item.id === detailButton.dataset.details);
    if (product) openProductDetails(product);
    return;
  }

  const addButton = event.target.closest("[data-add]");
  if (addButton) {
    const product = [...products, ...featuredListings].find(item => item.id === addButton.dataset.add);
    if (product) addToCart(product);
  }

  const favorite = event.target.closest("[data-favorite]");
  if (favorite) {
    const isFavorite = favorite.classList.toggle("active");
    favorite.textContent = isFavorite ? "♥" : "♡";
    favorite.setAttribute("aria-pressed", String(isFavorite));
    const stored = readDemoFavorites();
    const id = favorite.dataset.favorite;
    const next = isFavorite ? [...new Set([...stored, id])] : stored.filter(value => value !== id);
    localStorage.setItem("agroconecta-favorites", JSON.stringify(next));
  }
});

productDetail.addEventListener("click", event => {
  const addButton = event.target.closest("[data-detail-add]");
  if (!addButton) return;
  const product = products.find(item => item.id === addButton.dataset.detailAdd);
  if (!product) return;
  addToCart(product);
  closeProductDetails();
});

document.getElementById("closeDetails").addEventListener("click", closeProductDetails);
detailOverlay.addEventListener("click", event => {
  if (event.target === detailOverlay) closeProductDetails();
});

document.getElementById("cartItems").addEventListener("click", event => {
  const remove = event.target.closest("[data-remove]");
  const quantityButton = event.target.closest("[data-quantity]");
  try {
    if (remove) {
      window.AgroCart.remove(remove.dataset.remove);
    } else if (quantityButton) {
      const item = cart.get(quantityButton.dataset.id);
      if (!item) return;
      const nextQuantity = item.quantity + Number(quantityButton.dataset.quantity);
      if (nextQuantity < 1) window.AgroCart.remove(item.id);
      else window.AgroCart.setQuantity(item.id, nextQuantity);
    } else {
      return;
    }
    cart = new Map(window.AgroCart.list().map(item => [item.id, item]));
    updateCart();
  } catch (error) {
    showToast(error.message);
  }
});

window.addEventListener("agroconecta:cart-changed", () => {
  cart = new Map(window.AgroCart.list().map(item => [item.id, item]));
  updateCart();
});
window.addEventListener("storage", event => {
  if (event.key !== "agroconecta-cart") return;
  cart = new Map(window.AgroCart.list().map(item => [item.id, item]));
  updateCart();
});

document.getElementById("cartButton").addEventListener("click", openCart);
document.getElementById("closeCart").addEventListener("click", closeCart);
document.getElementById("drawerOverlay").addEventListener("click", closeCart);

document.getElementById("searchSubmit").addEventListener("click", () => {
  window.location.href = window.AgroRoutes.page(`catalog.html?q=${encodeURIComponent(document.getElementById("searchInput").value.trim())}`);
});
document.getElementById("searchInput").addEventListener("keydown", event => {
  if (event.key === "Enter") {
    window.location.href = window.AgroRoutes.page(`catalog.html?q=${encodeURIComponent(document.getElementById("searchInput").value.trim())}`);
  }
});

const mobileMenuButton = document.getElementById("mobileMenuButton");
const primaryNavigation = document.getElementById("primaryNavigation");

function setMobileMenuOpen(open) {
  primaryNavigation.classList.toggle("open", open);
  mobileMenuButton.setAttribute("aria-expanded", String(open));
  mobileMenuButton.setAttribute("aria-label", open ? "Cerrar menú" : "Abrir menú");
}

mobileMenuButton.addEventListener("click", () => {
  setMobileMenuOpen(mobileMenuButton.getAttribute("aria-expanded") !== "true");
});
primaryNavigation.addEventListener("click", event => {
  if (event.target.closest("a")) setMobileMenuOpen(false);
});

document.getElementById("viewAll").addEventListener("click", () => {
  window.location.href = window.AgroRoutes.page("catalog.html");
});

document.addEventListener("keydown", event => {
  if (event.key === "Escape") {
    closeCart();
    closeProductDetails();
    setMobileMenuOpen(false);
  }
});


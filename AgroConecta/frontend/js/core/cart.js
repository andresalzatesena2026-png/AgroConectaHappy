(() => {
  const storageKey = "agroconecta-cart";

  function read() {
    let items;
    try {
      items = JSON.parse(localStorage.getItem(storageKey) || "[]");
    } catch (error) {
      throw new Error("No se pudo leer el carrito guardado en este navegador.");
    }
    if (!Array.isArray(items)) throw new Error("El carrito guardado no tiene un formato válido.");
    return items.filter(item =>
      item && typeof item.id === "string" && typeof item.name === "string" &&
      Number.isFinite(Number(item.price)) && Number(item.price) >= 0 &&
      Number.isSafeInteger(Number(item.quantity)) && Number(item.quantity) > 0
    ).map(item => ({
      ...item,
      price:Number(item.price),
      quantity:Number(item.quantity),
      demo:Boolean(item.demo)
    }));
  }

  function save(items) {
    try {
      localStorage.setItem(storageKey, JSON.stringify(items));
    } catch (error) {
      throw new Error("No se pudo guardar el carrito. Revisa el espacio disponible del navegador.");
    }
    window.dispatchEvent(new CustomEvent("agroconecta:cart-changed"));
    refreshBadge();
    return items;
  }

  function list() {
    return read();
  }

  function add(product) {
    if (!product || !product.id || !product.name || product.price === null || product.price === undefined ||
        product.price === "" || !Number.isFinite(Number(product.price)) || Number(product.price) < 0) {
      throw new Error("Este producto no tiene un precio válido para agregarlo al carrito.");
    }
    const items = read();
    const existing = items.find(item => item.id === String(product.id));
    if (existing) {
      existing.quantity = Number(existing.quantity) + 1;
    } else {
      items.push({
        id:String(product.id),
        name:String(product.name),
        image:String(product.image || ""),
        price:Number(product.price),
        unit:String(product.unit || "unidad"),
        producer:String(product.producer || product.vendor || "Vendedor"),
        location:String(product.location || ""),
        quantity:1,
        demo:Boolean(product.demo),
        sellerId:product.sellerId ? String(product.sellerId) : ""
      });
    }
    return save(items);
  }

  function setQuantity(id, quantity) {
    const items = read();
    const item = items.find(entry => entry.id === String(id));
    if (!item) return items;
    const nextQuantity = Number(quantity);
    if (!Number.isSafeInteger(nextQuantity) || nextQuantity < 1) {
      throw new Error("La cantidad debe ser un número entero mayor que cero.");
    }
    item.quantity = nextQuantity;
    return save(items);
  }

  function updateListingDetails(id, listing) {
    const items = read();
    const item = items.find(entry => entry.id === String(id));
    if (!item) return items;
    if (!listing || listing.price === null || listing.price === undefined ||
        !Number.isFinite(Number(listing.price)) || Number(listing.price) < 0) {
      throw new Error("La publicación ya no tiene un precio válido. Revísala antes de continuar.");
    }
    item.name = String(listing.title || item.name);
    item.price = Number(listing.price);
    item.unit = String(listing.unit || "unidad");
    item.sellerId = String(listing.seller_id || item.sellerId || "");
    return save(items);
  }

  function remove(id) {
    return save(read().filter(item => item.id !== String(id)));
  }

  function clear() {
    return save([]);
  }

  function refreshBadge() {
    let count = 0;
    try {
      count = read().reduce((total, item) => total + Number(item.quantity), 0);
    } catch (error) {
      console.warn(error.message);
    }
    document.querySelectorAll("[data-cart-count]").forEach(badge => {
      badge.textContent = count > 99 ? "99+" : String(count);
      badge.hidden = count === 0;
    });
  }

  window.AgroCart = Object.freeze({ list, add, setQuantity, updateListingDetails, remove, clear, refreshBadge });
  window.addEventListener("storage", event => {
    if (event.key === storageKey) refreshBadge();
  });
  refreshBadge();
})();

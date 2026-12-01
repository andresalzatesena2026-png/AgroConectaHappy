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
    const client = window.AgroConectaSupabase && window.AgroConectaSupabase.client;
    if (client) {
      sync(client).catch(error => console.warn(`No se pudo sincronizar el carrito: ${error.message}`));
    }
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

  async function hydrate(client) {
    if (!client) return list();
    const { data:sessionData, error:sessionError } = await client.auth.getSession();
    if (sessionError) throw sessionError;
    const user = sessionData.session && sessionData.session.user;
    if (!user) return list();

    await client.from("carts").upsert({ user_id:user.id, status:"active" }, { onConflict:"user_id" });
    const { data:remoteItems, error } = await client
      .from("cart_items")
      .select("listing_id,quantity,listings(id,title,seller_id,price,unit,location,status)")
      .eq("cart_id", user.id);
    if (error) throw error;

    if (remoteItems && remoteItems.length) {
      const merged = read();
      for (const remote of remoteItems) {
        const existing = merged.find(item => item.id === String(remote.listing_id));
        if (existing) existing.quantity = Number(remote.quantity);
        else if (remote.listings && remote.listings.status === "active") {
          merged.push({
            id:String(remote.listing_id),
            name:String(remote.listings.title || "Publicación"),
            image:"",
            price:Number(remote.listings.price || 0),
            unit:String(remote.listings.unit || "unidad"),
            producer:"Vendedor",
            location:String(remote.listings.location || ""),
            quantity:Number(remote.quantity),
            demo:false,
            sellerId:String(remote.listings.seller_id || "")
          });
        }
      }
      save(merged);
    }
    return sync(client);
  }

  async function sync(client) {
    if (!client) return list();
    const { data:sessionData, error:sessionError } = await client.auth.getSession();
    if (sessionError) throw sessionError;
    const user = sessionData.session && sessionData.session.user;
    if (!user) return list();

    await client.from("carts").upsert({ user_id:user.id, status:"active" }, { onConflict:"user_id" });
    await client.from("cart_items").delete().eq("cart_id", user.id);
    const liveItems = list().filter(item => !item.demo);
    if (liveItems.length) {
      const rows = liveItems.map(item => ({
        cart_id:user.id,
        listing_id:item.id,
        quantity:item.quantity
      }));
      const { error } = await client.from("cart_items").insert(rows);
      if (error) throw error;
    }
    return list();
  }

  window.AgroCart = Object.freeze({ list, add, setQuantity, updateListingDetails, remove, clear, refreshBadge, hydrate, sync });
  window.addEventListener("storage", event => {
    if (event.key === storageKey) refreshBadge();
  });
  refreshBadge();
})();

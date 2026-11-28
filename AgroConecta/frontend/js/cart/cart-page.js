(() => {
  const itemsContainer = document.getElementById("cartPageItems");
  const status = document.getElementById("cartPageStatus");
  const escapeHTML = window.AgroMedia.escapeHTML;
  const checkoutButton = document.getElementById("coordinatePurchaseButton");
  const loginLink = document.getElementById("cartLoginLink");
  const messagesLink = document.getElementById("cartMessagesLink");
  const supabase = window.AgroConectaSupabase;
  let isCoordinating = false;

  function render() {
    try {
      const items = window.AgroCart.list();
      const count = items.reduce((total, item) => total + item.quantity, 0);
      const total = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
      document.getElementById("cartPageCount").textContent = String(count);
      document.getElementById("cartPageTotal").textContent = window.AgroMedia.formatCOP(total);
      document.getElementById("clearCartButton").disabled = items.length === 0;
      checkoutButton.disabled = items.length === 0 || isCoordinating;
      status.textContent = "";
      loginLink.hidden = true;
      messagesLink.hidden = true;
      if (!items.length) {
        itemsContainer.innerHTML = `<div class="cart-page-empty"><strong>Tu carrito está vacío</strong><p>Explora el catálogo y agrega los productos que te interesan.</p><a href="pages/catalog.html">Ir al catálogo</a></div>`;
        return;
      }
      itemsContainer.innerHTML = items.map(item => {
        const detailLink = item.demo ? "" : `pages/producto.html?source=listing&id=${encodeURIComponent(item.id)}`;
        return `
          <article class="cart-page-line">
            <div class="cart-page-line-image"><img src="${escapeHTML(item.image || "assets/images/products/hero-produce.jpg")}" alt="" loading="lazy" decoding="async" /></div>
            <div class="cart-page-line-copy">
              <h2>${escapeHTML(item.name)}</h2>
              <p>${escapeHTML(item.producer)}${item.location ? ` · ${escapeHTML(item.location)}` : ""}</p>
              <div class="cart-page-line-price">${window.AgroMedia.formatCOP(item.price)} / ${escapeHTML(item.unit)}</div>
              ${item.demo ? '<span class="cart-page-demo">PRODUCTO DE DEMOSTRACIÓN</span>' : `<a class="cart-page-contact" href="${detailLink}">Ver publicación y contactar</a>`}
            </div>
            <div class="cart-page-line-controls">
              <div class="cart-quantity-control" aria-label="Cantidad de ${escapeHTML(item.name)}">
                <button type="button" data-quantity="-1" data-id="${escapeHTML(item.id)}" aria-label="Reducir cantidad">−</button>
                <span>${item.quantity}</span>
                <button type="button" data-quantity="1" data-id="${escapeHTML(item.id)}" aria-label="Aumentar cantidad">+</button>
              </div>
              <button class="cart-remove-button" type="button" data-remove="${escapeHTML(item.id)}" aria-label="Quitar ${escapeHTML(item.name)} del carrito">×</button>
            </div>
          </article>`;
      }).join("");
    } catch (error) {
      status.textContent = error.message;
    }
  }

  itemsContainer.addEventListener("click", event => {
    const quantityButton = event.target.closest("[data-quantity]");
    const removeButton = event.target.closest("[data-remove]");
    try {
      if (quantityButton) {
        const item = window.AgroCart.list().find(entry => entry.id === quantityButton.dataset.id);
        if (!item) return;
        const nextQuantity = item.quantity + Number(quantityButton.dataset.quantity);
        if (nextQuantity < 1) window.AgroCart.remove(item.id);
        else window.AgroCart.setQuantity(item.id, nextQuantity);
      } else if (removeButton) {
        window.AgroCart.remove(removeButton.dataset.remove);
      }
      render();
    } catch (error) {
      status.textContent = error.message;
    }
  });

  document.getElementById("clearCartButton").addEventListener("click", () => {
    try {
      window.AgroCart.clear();
      render();
    } catch (error) {
      status.textContent = error.message;
    }
  });

  checkoutButton.addEventListener("click", async () => {
    if (isCoordinating) return;
    const client = supabase && supabase.client;
    if (!client) {
      status.textContent = (supabase && supabase.errorMessage) || "No se puede coordinar la compra porque falta configurar Supabase.";
      status.dataset.state = "error";
      return;
    }

    isCoordinating = true;
    checkoutButton.disabled = true;
    try {
      const { data:sessionData, error:sessionError } = await client.auth.getSession();
      if (sessionError) throw sessionError;
      const buyer = sessionData.session && sessionData.session.user;
      if (!buyer) {
        status.textContent = "Inicia sesión para enviar tu solicitud de compra a los vendedores.";
        status.dataset.state = "error";
        loginLink.hidden = false;
        return;
      }

      const cartItems = window.AgroCart.list();
      const liveItems = cartItems.filter(item => !item.demo);
      if (!liveItems.length) {
        status.textContent = "Tu carrito solo contiene productos de demostración. Agrega publicaciones reales para contactar a un vendedor.";
        status.dataset.state = "error";
        return;
      }

      const { data:listings, error:listingsError } = await client
        .from("listings")
        .select("id,title,seller_id,price,unit,status,availability,quantity")
        .in("id", liveItems.map(item => item.id))
        .eq("status", "active");
      if (listingsError) throw listingsError;
      const listingMap = new Map((listings || []).map(listing => [listing.id, listing]));
      const unavailable = liveItems.filter(item => !listingMap.has(item.id));
      if (unavailable.length) {
        throw new Error(`Estas publicaciones ya no están disponibles: ${unavailable.map(item => item.name).join(", ")}. Actualiza el carrito antes de continuar.`);
      }

      const changedListings = [];
      for (const item of liveItems) {
        const listing = listingMap.get(item.id);
        if (listing.price == null) {
          throw new Error(`${listing.title} ya no tiene precio publicado. Quita el producto del carrito y consulta al vendedor desde la publicación.`);
        }
        const currentUnit = listing.unit || "unidad";
        const currentPrice = Number(listing.price);
        if (listing.title !== item.name || currentUnit !== item.unit || currentPrice !== item.price) {
          window.AgroCart.updateListingDetails(item.id, listing);
          changedListings.push(listing.title);
        }
      }
      if (changedListings.length) {
        render();
        status.textContent = `El vendedor actualizó el precio o los datos de ${changedListings.join(", ")}. Revisa el carrito actualizado y vuelve a enviar la solicitud si estás de acuerdo.`;
        status.dataset.state = "error";
        return;
      }

      const sentConversationIds = [];
      const failures = [];
      for (const item of liveItems) {
        const listing = listingMap.get(item.id);
        if (listing.seller_id === buyer.id) {
          failures.push(`${item.name}: no puedes solicitar tu propia publicación.`);
          continue;
        }
        if (listing.availability === "Agotado" || (listing.quantity != null && item.quantity > Number(listing.quantity))) {
          failures.push(`${item.name}: no hay suficiente disponibilidad para ${item.quantity} ${listing.unit || item.unit}.`);
          continue;
        }

        try {
          let { data:conversation, error:conversationError } = await client
            .from("conversations")
            .select("id")
            .eq("buyer_id", buyer.id)
            .eq("seller_id", listing.seller_id)
            .eq("listing_id", listing.id)
            .maybeSingle();
          if (conversationError) throw conversationError;

          if (!conversation) {
            const result = await client
              .from("conversations")
              .insert({ buyer_id:buyer.id, seller_id:listing.seller_id, listing_id:listing.id })
              .select("id")
              .single();
            if (result.error) {
              if (result.error.code !== "23505") throw result.error;
              const retry = await client
                .from("conversations")
                .select("id")
                .eq("buyer_id", buyer.id)
                .eq("seller_id", listing.seller_id)
                .eq("listing_id", listing.id)
                .single();
              if (retry.error) throw retry.error;
              conversation = retry.data;
            } else {
              conversation = result.data;
            }
          }

          const unit = listing.unit || item.unit || "unidad";
          const currentPrice = listing.price == null ? null : Number(listing.price);
          const estimatedTotal = currentPrice == null ? "por confirmar" : window.AgroMedia.formatCOP(currentPrice * item.quantity);
          const body = [
            "Hola, me interesa coordinar la compra de este producto.",
            `Producto: ${listing.title}`,
            `Cantidad solicitada: ${item.quantity} ${unit}`,
            `Precio publicado: ${currentPrice == null ? "por confirmar" : `${window.AgroMedia.formatCOP(currentPrice)} / ${unit}`}`,
            `Subtotal estimado: ${estimatedTotal}`,
            "Por favor confirma disponibilidad, precio final, entrega y forma de pago. Esta solicitud no es un pedido confirmado."
          ].join("\n");
          const { error:messageError } = await client.from("messages").insert({
            conversation_id:conversation.id,
            sender_id:buyer.id,
            body
          });
          if (messageError) throw messageError;
          sentConversationIds.push(conversation.id);
        } catch (error) {
          failures.push(`${item.name}: ${error.message}`);
        }
      }

      if (sentConversationIds.length) {
        messagesLink.href = sentConversationIds.length === 1
          ? `pages/mensajes.html?conversation=${encodeURIComponent(sentConversationIds[0])}`
          : "pages/mensajes.html";
        messagesLink.hidden = false;
      }
      if (failures.length) {
        status.textContent = sentConversationIds.length
          ? `Se enviaron ${sentConversationIds.length} solicitud(es). Algunas no se pudieron enviar: ${failures.join(" ")}`
          : `No se pudieron enviar las solicitudes: ${failures.join(" ")}`;
        status.dataset.state = "error";
      } else {
        status.textContent = `Se enviaron ${sentConversationIds.length} solicitud(es) a los vendedores. Revisa tus mensajes para continuar la coordinación; aún no es un pedido confirmado.`;
        status.dataset.state = "success";
      }
    } catch (error) {
      status.textContent = error.message || "No se pudieron enviar las solicitudes de compra.";
      status.dataset.state = "error";
    } finally {
      isCoordinating = false;
      try {
        checkoutButton.disabled = window.AgroCart.list().length === 0;
      } catch (error) {
        checkoutButton.disabled = true;
      }
    }
  });

  window.addEventListener("agroconecta:cart-changed", render);
  window.addEventListener("storage", event => {
    if (event.key === "agroconecta-cart") render();
  });
  render();
})();

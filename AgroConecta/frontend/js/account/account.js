(() => {
  const status = document.getElementById("accountStatus");
  const welcome = document.getElementById("accountWelcome");
  const emailLabel = document.getElementById("accountEmail");
  const roleLabel = document.getElementById("accountRole");
  const client = window.AgroConectaSupabase && window.AgroConectaSupabase.client;
  const roleNames = { buyer: "Comprador", producer: "Productor agrícola", merchant: "Comerciante", seller: "Vendedor" };
  const publishSection = document.getElementById("publishSection");
  const publishForm = document.getElementById("publishForm");
  const publishStatus = document.getElementById("publishStatus");
  const listingPhotosInput = document.getElementById("listingPhotos");
  const currentListingPhotos = document.getElementById("currentListingPhotos");
  const photoInputHelp = document.getElementById("photoInputHelp");
  const profileAvatarInput = document.getElementById("avatarFile");
  let currentUser = null;
  let canManageListings = false;
  let currentListingPhotoCount = 0;
  const escapeHTML = window.AgroMedia.escapeHTML;

  function showError(message) {
    status.textContent = message;
    status.dataset.state = "error";
  }

  function setPublishStatus(message, state) {
    publishStatus.textContent = message;
    if (state) publishStatus.dataset.state = state;
    else delete publishStatus.dataset.state;
  }

  function setAccountCount(id, count, label) {
    const badge = document.getElementById(id);
    if (!badge) return;
    const safeCount = count || 0;
    badge.textContent = safeCount > 99 ? "99+" : String(safeCount);
    badge.setAttribute("aria-label", `${safeCount} ${label}`);
    badge.hidden = safeCount === 0;
  }

  async function loadAccountActivity() {
    try {
      const [favorites, conversations, notifications] = await Promise.all([
        client.from("favorites").select("listing_id", { count:"exact", head:true }).eq("user_id", currentUser.id),
        client.from("conversations").select("id", { count:"exact", head:true }).or(`buyer_id.eq.${currentUser.id},seller_id.eq.${currentUser.id}`),
        client.from("notifications").select("id", { count:"exact", head:true }).eq("user_id", currentUser.id).is("read_at", null)
      ]);
      const failedQuery = [
        ["favoritos", favorites],
        ["conversaciones", conversations],
        ["notificaciones", notifications]
      ].find(([, result]) => result.error);
      if (failedQuery) {
        showError(`Tu perfil está disponible, pero no se pudieron actualizar los contadores de ${failedQuery[0]}: ${failedQuery[1].error.message}`);
        return;
      }
      setAccountCount("favoriteCount", favorites.count, "favoritos");
      setAccountCount("messageCount", conversations.count, "conversaciones");
      setAccountCount("notificationCount", notifications.count, "notificaciones sin leer");
    } catch (error) {
      showError(`Tu perfil está disponible, pero no se pudieron actualizar los contadores: ${error.message}`);
    }
  }

  async function loadCatalogOptions() {
    const { data: categories, error: categoriesError } = await client.from("categories").select("id,name").eq("is_active", true).order("name");
    if (categoriesError) throw categoriesError;
    const categorySelect = document.getElementById("publishCategory");
    categorySelect.innerHTML = '<option value="">Selecciona una categoría</option>' +
      (categories || []).map(category => `<option value="${escapeHTML(category.id)}">${escapeHTML(category.name)}</option>`).join("");
  }

  async function loadSubcategories(categoryId) {
    const subcategorySelect = document.getElementById("publishSubcategory");
    subcategorySelect.innerHTML = '<option value="">Selecciona una subcategoría</option>';
    if (!categoryId) return;
    const { data: subcategories, error } = await client.from("subcategories").select("id,name").eq("category_id", categoryId).eq("is_active", true).order("name");
    if (error) throw error;
    subcategorySelect.innerHTML += (subcategories || []).map(item => `<option value="${escapeHTML(item.id)}">${escapeHTML(item.name)}</option>`).join("");
  }

  async function loadListings() {
    const container = document.getElementById("myListings");
    const { data, error } = await client
      .from("listings")
      .select("id,title,variety,location,price,unit,status,availability,description,category_id,subcategory_id,listing_photos(id,image_url,storage_path,sort_order)")
      .eq("seller_id", currentUser.id)
      .order("created_at", { ascending: false });
    if (error) throw error;
    if (!data?.length) {
      container.innerHTML = "<p>No tienes publicaciones todavía.</p>";
      return;
    }
    container.innerHTML = data.map(listing => {
      const photos = (listing.listing_photos || []).slice().sort((a, b) => a.sort_order - b.sort_order);
      return `
        <article class="listing-row" data-listing-id="${listing.id}">
          <div>
            <h3>${escapeHTML(listing.title)}</h3>
            <p>${listing.status === "active" ? "Activa" : "Inactiva"} · ${escapeHTML(listing.location)} · ${escapeHTML(listing.availability)}</p>
            <p>${listing.price == null ? "Precio por acordar" : `${window.AgroMedia.formatCOP(listing.price)} / ${escapeHTML(listing.unit || "unidad")}`}</p>
            ${photos.length ? `<div class="listing-row-photos">${photos.map(photo => {
              const imageURL = window.AgroMedia.publicImageURL(photo.image_url, "listing-images");
              return imageURL ? `<div class="listing-photo-card"><img src="${escapeHTML(imageURL)}" alt="Foto de ${escapeHTML(listing.title)}" loading="lazy" /></div>` : "";
            }).join("")}</div>` : ""}
          </div>
          <div class="listing-row-actions">
            <button type="button" data-edit-listing="${listing.id}">Editar</button>
            <button type="button" data-toggle-listing="${listing.id}">${listing.status === "active" ? "Desactivar" : "Activar"}</button>
            <button type="button" class="delete-listing" data-delete-listing="${listing.id}">Eliminar</button>
          </div>
        </article>`;
    }).join("");
  }

  async function loadOrders() {
    const container = document.getElementById("myOrders");
    const status = document.getElementById("ordersStatus");
    const { data:orders, error } = await client
      .from("orders")
      .select("id,buyer_id,seller_id,status,subtotal,delivery_address,observations,payment_method,payment_status,created_at,order_items(quantity,unit,unit_price,subtotal,listing_id,listings(title))")
      .or(`buyer_id.eq.${currentUser.id},seller_id.eq.${currentUser.id}`)
      .order("created_at", { ascending:false });
    if (error) throw error;
    if (!orders?.length) {
      container.innerHTML = "<p>No tienes pedidos ni ventas registrados.</p>";
      return;
    }
    const roleName = { pending:"Pendiente", confirmed:"Confirmado", preparing:"En preparación", in_transit:"En camino", delivered:"Entregado", cancelled:"Cancelado" };
    container.innerHTML = orders.map(order => {
      const isSeller = order.seller_id === currentUser.id;
      const items = (order.order_items || []).map(item =>
        `<li>${escapeHTML(item.listings?.title || "Producto")} · ${item.quantity} ${escapeHTML(item.unit)} · ${window.AgroMedia.formatCOP(item.subtotal)}</li>`
      ).join("");
      const statusOptions = isSeller
        ? ["pending","confirmed","preparing","in_transit","delivered","cancelled"].map(value =>
            `<option value="${value}" ${order.status === value ? "selected" : ""}>${roleName[value]}</option>`
          ).join("")
        : "";
      return `
        <article class="listing-row" data-order-id="${order.id}">
          <div>
            <h3>Pedido ${escapeHTML(order.id.slice(0,8).toUpperCase())}</h3>
            <p><strong>${roleName[order.status] || order.status}</strong> · ${window.AgroMedia.formatCOP(order.subtotal)}</p>
            <p>Entrega: ${escapeHTML(order.delivery_address)}</p>
            ${order.observations ? `<p>Notas: ${escapeHTML(order.observations)}</p>` : ""}
            <ul>${items}</ul>
          </div>
          ${isSeller ? `
            <div class="listing-row-actions">
              <select data-order-status="${order.id}" aria-label="Estado del pedido">${statusOptions}</select>
              <button type="button" data-save-order-status="${order.id}">Actualizar estado</button>
            </div>
          ` : order.status !== "cancelled" && order.status !== "delivered" ? `
            <div class="listing-row-actions"><button type="button" data-cancel-order="${order.id}">Cancelar pedido</button></div>
          ` : ""}
        </article>`;
    }).join("");
  }

  function renderEditPhotos(photos) {
    currentListingPhotoCount = photos.length;
    currentListingPhotos.hidden = !photos.length;
    currentListingPhotos.innerHTML = photos.map(photo => {
      const imageURL = window.AgroMedia.publicImageURL(photo.image_url, "listing-images");
      if (!imageURL) return "";
      return `<div class="listing-photo-card"><img src="${escapeHTML(imageURL)}" alt="Foto de publicación" loading="lazy" /><button type="button" data-remove-photo="${photo.id}">Quitar</button></div>`;
    }).join("");
    updatePhotoSelectionValidity();
  }

  function updatePhotoSelectionValidity() {
    const files = Array.from(listingPhotosInput.files || []);
    let message = currentListingPhotoCount + files.length > 5
      ? "Cada publicación puede tener máximo 5 fotos."
      : null;
    if (!message) {
      for (const file of files) {
        message = window.AgroMedia.validateImageFile(file, 5 * 1024 * 1024);
        if (message) break;
      }
    }
    listingPhotosInput.setCustomValidity(message || "");
    photoInputHelp.textContent = message || `${currentListingPhotoCount} de 5 fotos guardadas${files.length ? `; ${files.length} nueva(s) seleccionada(s)` : ""}. Hasta 5 MB por archivo.`;
    photoInputHelp.dataset.state = message ? "error" : "";
    return !message;
  }

  async function uploadListingPhotos(listingId, files) {
    if (!files.length) return;
    const bucket = client.storage.from("listing-images");
    const uploaded = [];
    try {
      for (const file of files) {
        const photoId = window.crypto.randomUUID ? window.crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
        const path = `${currentUser.id}/${listingId}/${photoId}`;
        const { error } = await bucket.upload(path, file, {
          cacheControl: "3600",
          contentType: file.type,
          upsert: false
        });
        if (error) throw error;
        const { data } = bucket.getPublicUrl(path);
        uploaded.push({ listing_id: listingId, image_url: data.publicUrl, storage_path: path });
      }
      const { error } = await client.from("listing_photos").insert(uploaded);
      if (error) throw error;
    } catch (error) {
      const paths = uploaded.map(photo => photo.storage_path);
      if (paths.length) {
        const { error: cleanupError } = await bucket.remove(paths);
        if (cleanupError) {
          throw new Error(`${error.message} No se pudieron limpiar las imágenes temporales: ${cleanupError.message}`);
        }
      }
      throw error;
    }
  }

  function resetPublishForm() {
    publishForm.reset();
    publishForm.elements.listingId.value = "";
    renderEditPhotos([]);
    listingPhotosInput.setCustomValidity("");
    document.getElementById("cancelPublish").hidden = true;
    document.getElementById("publishSubmit").textContent = "Publicar producto";
  }

  document.getElementById("profileForm").addEventListener("submit", async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const avatarFile = profileAvatarInput.files[0];
    const avatarError = window.AgroMedia.validateImageFile(avatarFile, 2 * 1024 * 1024);
    profileAvatarInput.setCustomValidity(avatarError || "");
    if (!form.reportValidity()) return;
    const profileStatus = document.getElementById("profileStatus");
    const submit = form.querySelector('[type="submit"]');
    submit.disabled = true;
    try {
      const { error } = await client.from("profiles").update({
        full_name:form.elements.fullName.value.trim(),
        phone:form.elements.phone.value.trim() || null,
        organization_name:form.elements.organizationName.value.trim() || null,
        location:form.elements.location.value.trim() || null,
        description:form.elements.description.value.trim() || null
      }).eq("id", currentUser.id);
      if (error) throw error;
      let nextAvatarURL = null;
      if (avatarFile) {
        const path = `${currentUser.id}/avatar`;
        const avatarBucket = client.storage.from("profile-avatars");
        const { error: uploadError } = await avatarBucket.upload(path, avatarFile, {
          cacheControl: "3600",
          contentType: avatarFile.type,
          upsert: true
        });
        if (uploadError) {
          profileStatus.textContent = `Los datos se guardaron, pero no se pudo cargar la foto: ${uploadError.message}`;
          profileStatus.dataset.state = "error";
          return;
        }
        const { data: avatarData } = avatarBucket.getPublicUrl(path);
        const avatarURL = `${avatarData.publicUrl}?v=${Date.now()}`;
        const { error: avatarProfileError } = await client.from("profiles").update({ avatar_url: avatarURL }).eq("id", currentUser.id);
        if (avatarProfileError) {
          profileStatus.textContent = `La foto se cargó, pero no se pudo guardar en el perfil: ${avatarProfileError.message}`;
          profileStatus.dataset.state = "error";
          return;
        }
        nextAvatarURL = avatarURL;
      }
      profileStatus.textContent = "Perfil actualizado.";
      profileStatus.dataset.state = "success";
      welcome.textContent = `Hola, ${form.elements.fullName.value.trim()}`;
      if (nextAvatarURL) document.getElementById("accountAvatar").src = nextAvatarURL;
    } catch (error) {
      profileStatus.textContent = `No se pudo actualizar el perfil: ${error.message}`;
      profileStatus.dataset.state = "error";
    } finally {
      submit.disabled = false;
    }
  });

  profileAvatarInput.addEventListener("change", () => {
    const error = window.AgroMedia.validateImageFile(profileAvatarInput.files[0], 2 * 1024 * 1024);
    profileAvatarInput.setCustomValidity(error || "");
  });

  async function loadAccount() {
    if (!client) {
      showError(window.AgroConectaSupabase && window.AgroConectaSupabase.errorMessage ? window.AgroConectaSupabase.errorMessage : "La conexión con Supabase no está disponible.");
      welcome.textContent = "No se pudo cargar la cuenta";
      return;
    }
    try {
      const { data: sessionData, error: sessionError } = await client.auth.getSession();
      if (sessionError) throw sessionError;
      const user = sessionData.session?.user;
      if (!user) {
        window.location.replace(`${window.AgroRoutes.page("index.html")}?auth=login`);
        return;
      }
      currentUser = user;
      const { data: profile, error: profileError } = await client.from("profiles").select("full_name, phone, role, organization_name, location, description, avatar_url").eq("id", currentUser.id).maybeSingle();
      if (profileError) throw profileError;
      if (!profile || !roleNames[profile.role]) throw new Error("No se encontró un perfil válido para esta cuenta.");

      welcome.textContent = `Hola, ${profile.full_name}`;
      const avatarURL = window.AgroMedia.publicImageURL(profile.avatar_url, "profile-avatars");
      if (avatarURL) document.getElementById("accountAvatar").src = avatarURL;
      emailLabel.textContent = currentUser.email || "";
      roleLabel.textContent = `Perfil: ${roleNames[profile.role]}${profile.organization_name ? ` · ${profile.organization_name}` : ""}`;
      const profileForm = document.getElementById("profileForm");
      profileForm.elements.fullName.value = profile.full_name || "";
      profileForm.elements.phone.value = profile.phone || "";
      profileForm.elements.organizationName.value = profile.organization_name || "";
      profileForm.elements.location.value = profile.location || "";
      profileForm.elements.description.value = profile.description || "";
      document.querySelectorAll("[data-role-panel]").forEach(panel => {
        panel.hidden = panel.dataset.rolePanel !== profile.role;
      });
      await loadAccountActivity();
      canManageListings = profile.role !== "buyer";
      publishSection.hidden = !canManageListings;
      if (canManageListings) {
        await loadCatalogOptions();
        await loadListings();
      }
      await loadOrders();
    } catch (error) {
      welcome.textContent = "No se pudo cargar la cuenta";
      showError(`No se pudo verificar tu perfil: ${error.message}`);
    }
  }

  document.getElementById("publishCategory").addEventListener("change", async event => {
    try {
      await loadSubcategories(event.target.value);
    } catch (error) {
      setPublishStatus(`No se pudieron cargar las subcategorías: ${error.message}`, "error");
    }
  });

  listingPhotosInput.addEventListener("change", updatePhotoSelectionValidity);

  publishForm.addEventListener("submit", async event => {
    event.preventDefault();
    if (!canManageListings) {
      setPublishStatus("Las cuentas compradoras pueden explorar el catálogo, guardar favoritos y contactar vendedores; no pueden publicar.", "error");
      return;
    }
    if (!updatePhotoSelectionValidity()) {
      listingPhotosInput.reportValidity();
      return;
    }
    if (!publishForm.reportValidity()) return;
    const form = new FormData(publishForm);
    const listingId = form.get("listingId");
    const photoFiles = Array.from(listingPhotosInput.files || []);
    const payload = {
      seller_id: currentUser.id,
      title: form.get("title").trim(),
      category_id: form.get("categoryId"),
      subcategory_id: form.get("subcategoryId"),
      variety: form.get("variety").trim() || null,
      price: form.get("price") === "" ? null : Number(form.get("price")),
      unit: form.get("unit") || null,
      quantity: form.get("quantity") === "" ? null : Number(form.get("quantity")),
      location: form.get("location").trim(),
      availability: form.get("availability"),
      description: form.get("description").trim() || null
    };
    const submit = document.getElementById("publishSubmit");
    submit.disabled = true;
    submit.textContent = listingId ? "Guardando…" : "Publicando…";
    try {
      const response = listingId
        ? await client.from("listings").update(payload).eq("id", listingId).eq("seller_id", currentUser.id).select("id").single()
        : await client.from("listings").insert(payload).select("id").single();
      if (response.error) throw response.error;
      const savedListingId = listingId || response.data.id;
      if (photoFiles.length) {
        try {
          await uploadListingPhotos(savedListingId, photoFiles);
        } catch (error) {
          setPublishStatus(`La publicación se guardó, pero no se pudieron guardar sus fotos: ${error.message}`, "error");
          resetPublishForm();
          await loadListings();
          return;
        }
      }
      setPublishStatus(listingId ? "Publicación actualizada." : "Producto publicado.", "success");
      resetPublishForm();
      await loadListings();
    } catch (error) {
      setPublishStatus(`No se pudo guardar la publicación: ${error.message}`, "error");
    } finally {
      submit.disabled = false;
      submit.textContent = "Publicar producto";
    }
  });

  document.getElementById("cancelPublish").addEventListener("click", resetPublishForm);

  document.getElementById("myListings").addEventListener("click", async event => {
    const edit = event.target.closest("[data-edit-listing]");
    const toggle = event.target.closest("[data-toggle-listing]");
    const remove = event.target.closest("[data-delete-listing]");
    try {
      if (edit) {
        const { data, error } = await client.from("listings").select("*,listing_photos(id,image_url,storage_path,sort_order)").eq("id", edit.dataset.editListing).eq("seller_id", currentUser.id).single();
        if (error) throw error;
        publishForm.elements.listingId.value = data.id;
        publishForm.elements.title.value = data.title || "";
        publishForm.elements.categoryId.value = data.category_id || "";
        await loadSubcategories(data.category_id);
        publishForm.elements.subcategoryId.value = data.subcategory_id || "";
        publishForm.elements.variety.value = data.variety || "";
        publishForm.elements.price.value = data.price ?? "";
        publishForm.elements.unit.value = data.unit || "";
        publishForm.elements.quantity.value = data.quantity ?? "";
        publishForm.elements.location.value = data.location || "";
        publishForm.elements.availability.value = data.availability || "Disponible";
        publishForm.elements.description.value = data.description || "";
        renderEditPhotos((data.listing_photos || []).slice().sort((a, b) => a.sort_order - b.sort_order));
        document.getElementById("cancelPublish").hidden = false;
        document.getElementById("publishSubmit").textContent = "Guardar cambios";
        publishSection.scrollIntoView({ behavior: "smooth", block: "start" });
      }
      if (toggle) {
        const row = toggle.closest("[data-listing-id]");
        const isActive = row.querySelector("[data-toggle-listing]").textContent === "Desactivar";
        const { error } = await client.from("listings").update({ status: isActive ? "inactive" : "active" }).eq("id", toggle.dataset.toggleListing).eq("seller_id", currentUser.id);
        if (error) throw error;
        await loadListings();
      }
      if (remove && window.confirm("¿Eliminar definitivamente esta publicación y sus fotografías?")) {
        const { data: photos, error: photosError } = await client.from("listing_photos").select("storage_path").eq("listing_id", remove.dataset.deleteListing);
        if (photosError) throw photosError;
        const { error } = await client.from("listings").delete().eq("id", remove.dataset.deleteListing).eq("seller_id", currentUser.id);
        if (error) throw error;
        const paths = (photos || []).map(photo => photo.storage_path).filter(Boolean);
        if (paths.length) {
          const { error: storageError } = await client.storage.from("listing-images").remove(paths);
          if (storageError) {
            setPublishStatus(`La publicación se eliminó, pero no se pudieron limpiar algunas fotos: ${storageError.message}`, "error");
            await loadListings();
            return;
          }
        }
        await loadListings();
      }
    } catch (error) {
      setPublishStatus(`No se pudo gestionar la publicación: ${error.message}`, "error");
    }
  });

  document.getElementById("myOrders").addEventListener("click", async event => {
    const saveStatus = event.target.closest("[data-save-order-status]");
    const cancelOrder = event.target.closest("[data-cancel-order]");
    const statusElement = document.getElementById("ordersStatus");
    try {
      if (saveStatus) {
        const select = document.querySelector(`[data-order-status="${saveStatus.dataset.saveOrderStatus}"]`);
        const { error } = await client
          .from("orders")
          .update({ status:select.value })
          .eq("id", saveStatus.dataset.saveOrderStatus);
        if (error) throw error;
        statusElement.textContent = "Estado del pedido actualizado.";
        statusElement.dataset.state = "success";
        await loadOrders();
      }
      if (cancelOrder) {
        if (!window.confirm("¿Cancelar este pedido? El inventario reservado será restaurado.")) return;
        const { error } = await client
          .from("orders")
          .update({ status:"cancelled" })
          .eq("id", cancelOrder.dataset.cancelOrder);
        if (error) throw error;
        statusElement.textContent = "Pedido cancelado e inventario restaurado.";
        statusElement.dataset.state = "success";
        await loadOrders();
      }
    } catch (error) {
      statusElement.textContent = `No se pudo actualizar el pedido: ${error.message}`;
      statusElement.dataset.state = "error";
    }
  });

  currentListingPhotos.addEventListener("click", async event => {
    const button = event.target.closest("[data-remove-photo]");
    const listingId = publishForm.elements.listingId.value;
    if (!button || !listingId || !window.confirm("¿Quitar esta fotografía de la publicación?")) return;
    try {
      const { data: photo, error: photoError } = await client.from("listing_photos").select("id,storage_path").eq("id", button.dataset.removePhoto).eq("listing_id", listingId).single();
      if (photoError) throw photoError;
      const { error } = await client.from("listing_photos").delete().eq("id", photo.id).eq("listing_id", listingId);
      if (error) throw error;
      if (photo.storage_path) {
        const { error: storageError } = await client.storage.from("listing-images").remove([photo.storage_path]);
        if (storageError) {
          setPublishStatus(`La foto se quitó de la publicación, pero no se pudo borrar del almacenamiento: ${storageError.message}`, "error");
          await loadListings();
          return;
        }
      }
      const { data: photos, error: listError } = await client.from("listing_photos").select("id,image_url,storage_path,sort_order").eq("listing_id", listingId).order("sort_order");
      if (listError) throw listError;
      renderEditPhotos(photos || []);
      await loadListings();
    } catch (error) {
      setPublishStatus(`No se pudo quitar la fotografía: ${error.message}`, "error");
    }
  });

  document.getElementById("signOutButton").addEventListener("click", async event => {
    const button = event.currentTarget;
    button.disabled = true;
    try {
      if (!client) throw new Error("Supabase no está configurado.");
      const { error } = await client.auth.signOut();
      if (error) throw error;
      window.location.replace(window.AgroRoutes.page("index.html"));
    } catch (error) {
      showError(`No se pudo cerrar la sesión: ${error.message}`);
    } finally {
      button.disabled = false;
    }
  });

  loadAccount();
})();

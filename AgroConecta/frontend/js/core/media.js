(() => {
  const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
  const allowedBuckets = new Set(["listing-images", "profile-avatars"]);
  const copFormatter = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 0 });

  function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[character]);
  }

  function validateImageFile(file, maxBytes) {
    if (!file) return null;
    if (!allowedTypes.has(file.type)) return "Usa una imagen JPG, PNG o WebP.";
    if (file.size > maxBytes) return `La imagen supera el límite de ${Math.floor(maxBytes / 1024 / 1024)} MB.`;
    return null;
  }

  function formatCOP(value) {
    const amount = Number(value);
    if (!Number.isFinite(amount)) throw new TypeError("El precio debe ser un número válido.");
    return `COP $${copFormatter.format(amount)}`;
  }

  function publicImageURL(value, bucket) {
    const config = window.AGROCONECTA_SUPABASE_CONFIG;
    if (!value || !config?.url || !allowedBuckets.has(bucket)) return null;

    try {
      const projectURL = new URL(config.url);
      const imageURL = new URL(value, document.baseURI);
      const bucketPath = `/storage/v1/object/public/${bucket}/`;
      if (imageURL.origin !== projectURL.origin || !imageURL.pathname.startsWith(bucketPath)) return null;
      return imageURL.href;
    } catch (error) {
      return null;
    }
  }

  window.AgroMedia = Object.freeze({ escapeHTML, formatCOP, publicImageURL, validateImageFile });
})();

(() => {
  const button = document.getElementById("mobileMenuButton");
  const navigation = document.getElementById("primaryNavigation");
  if (!button || !navigation) return;

  function setOpen(open) {
    navigation.classList.toggle("open", open);
    button.setAttribute("aria-expanded", String(open));
    button.setAttribute("aria-label", open ? "Cerrar menú" : "Abrir menú");
  }

  button.addEventListener("click", () => {
    setOpen(button.getAttribute("aria-expanded") !== "true");
  });
  navigation.addEventListener("click", event => {
    if (event.target.closest("a, button")) setOpen(false);
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape") setOpen(false);
  });
})();

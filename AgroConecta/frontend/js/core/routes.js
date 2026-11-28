(() => {
  function page(path) {
    const base = document.querySelector("base");
    const appRoot = base ? base.href : document.baseURI;
    return new URL(`pages/${path}`, appRoot).href;
  }

  window.AgroRoutes = Object.freeze({ page });
})();

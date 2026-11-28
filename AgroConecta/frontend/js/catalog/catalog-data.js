window.AgroConectaCatalog = Object.freeze({
  categories: [
    {
      id: "frutas",
      name: "Frutas",
      description: "Frutas frescas de clima tropical, frío y cítricos.",
      image: "assets/images/products/avocado-hass.jpg",
      subcategories: ["Tropicales", "Clima frío", "Cítricos", "Exóticas"]
    },
    {
      id: "verduras",
      name: "Verduras y hortalizas",
      description: "Hortalizas de fruto, hojas, bulbos y aliños.",
      image: "assets/images/products/tomato-chonto.jpg",
      subcategories: ["Hortalizas de fruto", "Hortalizas de hojas", "Bulbos y aliños", "Raíces y vegetales"]
    },
    {
      id: "tuberculos",
      name: "Tubérculos y raíces",
      description: "Tubérculos y raíces frescas para el hogar y el comercio.",
      image: "assets/images/products/potato.jpg",
      subcategories: ["Papa", "Raíces frescas", "Tubérculos tropicales"]
    },
    {
      id: "leguminosas",
      name: "Leguminosas",
      description: "Fríjoles, habas, arvejas, lentejas y garbanzos.",
      image: "assets/images/products/chickpeas.jpg",
      subcategories: ["Fríjoles", "Habas y arvejas", "Lentejas", "Otros legumbres"]
    },
    {
      id: "granos",
      name: "Cereales y granos",
      description: "Granos secos, cereales y semillas agrícolas.",
      image: "assets/images/products/corn.jpg",
      subcategories: ["Maíz", "Arroz", "Cereales", "Semillas"]
    },
    {
      id: "hierbas",
      name: "Hierbas aromáticas",
      description: "Hierbas frescas y aromáticas para cocina y comercio.",
      image: "assets/images/products/mint.jpg",
      subcategories: ["Hierbas frescas", "Condimentos", "Infusiones"]
    }
  ],
  products: [
    { id: "demo-tomate", name: "Tomate", variety: "Chonto", category: "verduras", subcategory: "Hortalizas de fruto", location: "Sopó, Cundinamarca", price: 8500, unit: "kg", image: "assets/images/products/tomato-chonto.jpg", vendor: "Huerta La Montaña", vendorType: "Productor", availability: "Disponible", demo: true },
    { id: "demo-aguacate", name: "Aguacate", variety: "Hass", category: "frutas", subcategory: "Tropicales", location: "Fredonia, Antioquia", price: 6800, unit: "kg", image: "assets/images/products/avocado-hass.jpg", vendor: "Finca El Arrayán", vendorType: "Productor", availability: "Temporada", demo: true },
    { id: "demo-zanahoria", name: "Zanahoria", variety: "Nantes", category: "verduras", subcategory: "Raíces y vegetales", location: "Tunja, Boyacá", price: 4200, unit: "kg", image: "assets/images/products/carrot.jpg", vendor: "Cooperativa Tierra Viva", vendorType: "Comerciante", availability: "Disponible", demo: true },
    { id: "demo-pina", name: "Piña", variety: "Golden", category: "frutas", subcategory: "Tropicales", location: "Lebrija, Santander", price: 7200, unit: "unidad", image: "assets/images/products/pineapple.jpg", vendor: "Cultivos La Esperanza", vendorType: "Productor", availability: "Temporada", demo: true },
    { id: "demo-papa", name: "Papa criolla", variety: "Criolla", category: "tuberculos", subcategory: "Papa", location: "Villa de Leyva, Boyacá", price: 5200, unit: "kg", image: "assets/images/products/potato.jpg", vendor: "Finca Tierra Alta", vendorType: "Productor", availability: "Disponible", demo: true },
    { id: "demo-mango", name: "Mango", variety: "Tommy", category: "frutas", subcategory: "Tropicales", location: "Tocaima, Cundinamarca", price: 5600, unit: "kg", image: "assets/images/products/mango.jpg", vendor: "Asociación Frutos del Sol", vendorType: "Productor", availability: "Temporada", demo: true },
    { id: "demo-garbanzo", name: "Garbanzo seco", variety: "Kabuli", category: "leguminosas", subcategory: "Otros legumbres", location: "Marinilla, Antioquia", price: 9800, unit: "kg", image: "assets/images/products/chickpeas.jpg", vendor: "Productores del Oriente", vendorType: "Vendedor", availability: "Disponible", demo: true },
    { id: "demo-maiz", name: "Maíz", variety: "Amarillo", category: "granos", subcategory: "Maíz", location: "Palmira, Valle del Cauca", price: 3900, unit: "kg", image: "assets/images/products/corn.jpg", vendor: "AgroCampo del Valle", vendorType: "Comerciante", availability: "Disponible", demo: true },
    { id: "demo-fresa", name: "Fresa", variety: "Albión", category: "frutas", subcategory: "Clima frío", location: "Guasca, Cundinamarca", price: 9200, unit: "bandeja", image: "assets/images/products/strawberries.jpg", vendor: "Huerta Fresal", vendorType: "Productor", availability: "Temporada", demo: true },
    { id: "demo-hierbabuena", name: "Hierbabuena", variety: "Común", category: "hierbas", subcategory: "Hierbas frescas", location: "La Calera, Cundinamarca", price: 2800, unit: "manojo", image: "assets/images/products/mint.jpg", vendor: "Huerta Aromas", vendorType: "Productor", availability: "Disponible", demo: true },
    { id: "demo-papa-sabanera", name: "Papa sabanera", variety: "Sabanera", category: "tuberculos", subcategory: "Papa", location: "Cereté, Córdoba", price: 3600, unit: "kg", image: "assets/images/products/potato-sabanera.jpg", vendor: "Finca El Recuerdo", vendorType: "Productor", availability: "Disponible", demo: true },
    { id: "demo-yuca", name: "Yuca", variety: "Valencia", category: "tuberculos", subcategory: "Raíces frescas", location: "Cereté, Córdoba", price: 3200, unit: "kg", image: "assets/images/products/cassava.jpg", vendor: "Finca El Recuerdo", vendorType: "Productor", availability: "Disponible", demo: true },
    { id: "demo-naranja", name: "Naranja", variety: "Valencia", category: "frutas", subcategory: "Cítricos", location: "La Mesa, Cundinamarca", price: 4100, unit: "kg", image: "assets/images/products/oranges.jpg", vendor: "Frutales del Tequendama", vendorType: "Productor", availability: "Temporada", demo: true },
    { id: "demo-lechuga", name: "Lechuga", variety: "Ashbrook", category: "verduras", subcategory: "Hortalizas de hojas", location: "Mosquera, Cundinamarca", price: 3300, unit: "unidad", image: "assets/images/products/lettuce.jpg", vendor: "Huerta Verde", vendorType: "Productor", availability: "Disponible", demo: true },
    { id: "demo-frijol", name: "Fríjol", variety: "Cargamanto", category: "leguminosas", subcategory: "Fríjoles", location: "La Ceja, Antioquia", price: 9200, unit: "kg", image: "assets/images/products/kidney-beans.jpg", vendor: "Asociación Semillas Andinas", vendorType: "Productor", availability: "Disponible", demo: true },
    { id: "demo-arroz", name: "Arroz", variety: "Integral", category: "granos", subcategory: "Arroz", location: "Espinal, Tolima", price: 5600, unit: "kg", image: "assets/images/products/rice-grains.jpg", vendor: "Productores del Tolima", vendorType: "Productor", availability: "Disponible", demo: true },
    { id: "demo-cilantro", name: "Cilantro", variety: "Común", category: "hierbas", subcategory: "Hierbas frescas", location: "Cota, Cundinamarca", price: 2500, unit: "manojo", image: "assets/images/products/coriander-leaves.jpg", vendor: "Huerta Aromas", vendorType: "Productor", availability: "Disponible", demo: true }
  ]
});

# GlowNight · Estilista de Looks de Fiesta

Proyecto final de la asignatura **Diseño Web Avanzado** (UDIT · curso 2026/2027).

**Equipo:** Álvaro Martín (`pokmadriz`) y Natalia Martínez (`natalia22mar`)  
**Web publicada (GitHub Pages):** https://pokmadriz.github.io/Api-GlowNight/

---

## ¿Qué hace GlowNight?

GlowNight es una aplicación web dinámica que conecta en tiempo real con la API pública de **DummyJSON** para montar looks de fiesta completos (vestido o top, zapatos, bolso, joyas, reloj y gafas) a partir de prendas reales.

### Funcionalidades principales

- **Generador de look interactivo:** combina 6 categorías de fiesta con un clic, calcula el precio total en vivo, permite volver a sortear una prenda concreta (`↻ Cambiar`) y bloquear las favoritas con candado (`🔒`).
- **Carrusel de los más deseados:** muestra las 10 prendas mejor valoradas mediante **Swiper.js**.
- **Catálogo dinámico:** incluye buscador en tiempo real, filtros por categoría y paginación con botón «Cargar más».
- **Vista de detalle (modal):** al pulsar en cualquier imagen se carga la ficha completa desde la API con galería de miniaturas, etiquetas, pestañas (Descripción, Detalles, Reseñas) y botón «+ Añadir al look».
- **Animaciones e interacciones de scroll:** subtítulo dinámico en el hero con **Typed.js**, animaciones de entrada escalonadas con **AOS** (incluyendo tarjetas cargadas dinámicamente tras `fetch()`), barra de progreso de lectura superior, cabecera dinámica al hacer scroll, botón flotante «Volver arriba» y microinteracciones CSS3 en tarjetas y botones.
- **Estados de interfaz y respaldo de datos:** indicador de carga (spinner y skeletons), mensajes de error con botón «Reintentar», aviso de «Sin resultados» y valores de respaldo cuando faltan imágenes o campos en la API.
- **Diseño responsive:** adaptado con media queries a 3 resoluciones (móvil, tablet a `768px` y escritorio a `1100px`), usando CSS3 con variables, Flexbox y Grid (sin frameworks CSS).

---

## API utilizada

Se consume la API pública **DummyJSON Products** (`https://dummyjson.com/docs/products`) mediante `fetch()`:

- `GET /products/category/{categoria}` — carga productos de las categorías `womens-dresses`, `tops`, `womens-shoes`, `womens-bags`, `womens-jewellery`, `womens-watches` y `sunglasses`.
- `GET /products/search?q={texto}&limit=0` — búsqueda de prendas por palabra clave.
- `GET /products/{id}` — ficha detallada de un producto concreto para el modal.

---

## Tecnologías y librerías

- **HTML5 semántico** y **CSS3** (variables en `:root`, Flexbox, Grid, transiciones, `@keyframes`, media queries y `prefers-reduced-motion`).
- **JavaScript (ES6)** + **jQuery 3.7.1** (CDN): menú responsive hamburguesa, barra de progreso de scroll, cabecera dinámica, botón «Volver arriba», acordeón de tips, modal de detalle, pestañas y filtros.
- **AOS 2.3.4** (Animate On Scroll, CDN): animaciones escalonadas al hacer scroll con `AOS.refresh()` sobre contenido dinámico.
- **Typed.js 2.1.0** (CDN): efecto máquina de escribir en el subtítulo del hero con respaldo estático y respeto a `prefers-reduced-motion`.
- **Swiper 11.1.14** (CDN): carrusel táctil de prendas destacadas.

---

## Estructura del proyecto

```text
Api-GlowNight/
├── index.html        # Estructura semántica HTML5
├── css/
│   └── style.css     # Estilos, variables CSS3, microinteracciones y responsive
├── js/
│   └── script.js     # Lógica Fetch API, jQuery, AOS, Typed.js y Swiper
└── README.md         # Documentación del proyecto
```

---

## Flujo de trabajo con ramas en Git

- `main`: rama principal publicada en GitHub Pages.
- `dev_natalia`: rama personal de Natalia Martínez (estructura inicial, diseño visual y base de la web).
- `dev_alvaro`: rama personal de Álvaro Martín (refactorización, legibilidad del código, corrección tipográfica, animaciones de scroll con AOS y Typed.js, validación W3C y documentación, integrada mediante Pull Requests en `main`).

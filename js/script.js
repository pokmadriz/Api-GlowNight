/* ==========================================================================
   GlowNight · Lógica principal (Fetch API + jQuery + AOS + Swiper + Typed.js)
   API pública: DummyJSON (https://dummyjson.com/docs/products)
   ========================================================================== */

const API = 'https://dummyjson.com';

// Imagen SVG de respaldo si un producto no trae foto o falla al cargar
const PLACEHOLDER_IMG =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400">' +
      '<rect width="400" height="400" fill="#2a1d4d"/>' +
      '<text x="200" y="210" font-size="64" text-anchor="middle" fill="#ff3d9a">✦</text>' +
    '</svg>'
  );

// Definición de los 6 espacios del generador de look
const SLOTS = [
  { key: 'top', label: 'Vestido / Top', cats: ['womens-dresses', 'tops'] },
  { key: 'shoes', label: 'Zapatos', cats: ['womens-shoes'] },
  { key: 'bag', label: 'Bolso', cats: ['womens-bags'] },
  { key: 'jewel', label: 'Joyas', cats: ['womens-jewellery'] },
  { key: 'watch', label: 'Reloj', cats: ['womens-watches'] },
  { key: 'glasses', label: 'Gafas', cats: ['sunglasses'] }
];

// Lista única de categorías de la API que usa la web
const CATS = [...new Set(SLOTS.flatMap(slot => slot.cats))];

// Nombres legibles en español para cada categoría
const CAT_NAMES = {
  'womens-dresses': 'Vestidos',
  tops: 'Tops',
  'womens-shoes': 'Zapatos',
  'womens-bags': 'Bolsos',
  'womens-jewellery': 'Joyas',
  'womens-watches': 'Relojes',
  sunglasses: 'Gafas'
};

// Estado central de la aplicación
const state = {
  look: {},       // Prenda actual en cada hueco del look
  locked: {},     // Huecos bloqueados con candado
  cat: 'all',     // Categoría activa en el catálogo
  q: '',          // Texto buscado en el catálogo
  items: [],      // Resultados actuales del catálogo
  shown: 0,       // Cuántos elementos se muestran ahora mismo
  step: 8,        // Cuántos elementos añade el botón "Cargar más"
  token: 0        // Control para descartar peticiones antiguas de búsqueda
};

// Caché en memoria por categoría para no repetir peticiones innecesarias
const cache = {};
let featuredSwiper = null;

/* --------------------------------------------------------------------------
   1. Funciones auxiliares (formato, seguridad y manejo de datos vacíos)
   -------------------------------------------------------------------------- */

// Escapa caracteres HTML para evitar inyecciones al generar plantillas
function esc(text) {
  return String(text ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[char]));
}

// Formatea precios con dos decimales y coma decimal
function money(value) {
  return (Number(value) || 0).toFixed(2).replace('.', ',') + ' $';
}

// Devuelve la imagen del producto o el SVG de respaldo si falta
function productImage(product) {
  return product.thumbnail || (product.images && product.images[0]) || PLACEHOLDER_IMG;
}

// Convierte una valoración numérica (0-5) en estrellas
function stars(rating) {
  const rounded = Math.max(0, Math.min(5, Math.round(Number(rating) || 0)));
  return '★'.repeat(rounded) + '☆'.repeat(5 - rounded);
}

// Muestra el precio tachado si el producto tiene descuento
function oldPriceHTML(product) {
  if (product.discountPercentage > 1 && product.price) {
    const original = product.price / (1 - product.discountPercentage / 100);
    return '<span class="old">' + money(original) + '</span>';
  }
  return '';
}

// Construye un bloque visual de estado: carga (spinner), error o vacío
function stateBox(type, message, showRetry) {
  const spinner = type === 'load' ? '<div class="spinner"></div>' : '';
  const retryBtn = showRetry
    ? '<br><button type="button" class="btn ghost retry">Reintentar</button>'
    : '';
  return '<div class="state ' + type + '">' + spinner + message + retryBtn + '</div>';
}

// Refresca AOS tras inyectar tarjetas dinámicas desde la API
function refreshAOS() {
  if (typeof AOS !== 'undefined' && typeof AOS.refresh === 'function') {
    AOS.refresh();
  }
}

// Si una imagen externa falla al cargar, se sustituye por el SVG de respaldo
document.addEventListener(
  'error',
  event => {
    if (event.target.tagName === 'IMG' && !event.target.dataset.fallback) {
      event.target.dataset.fallback = '1';
      event.target.src = PLACEHOLDER_IMG;
    }
  },
  true
);

/* --------------------------------------------------------------------------
   2. Capa de conexión con la API (fetch)
   -------------------------------------------------------------------------- */

async function fetchAPI(path) {
  const response = await fetch(API + path);
  if (!response.ok) {
    throw new Error('Error HTTP ' + response.status);
  }
  return response.json();
}

async function getCategoryProducts(category) {
  if (!cache[category]) {
    cache[category] = fetchAPI('/products/category/' + category)
      .then(data => data.products || [])
      .catch(error => {
        delete cache[category];
        throw error;
      });
  }
  return cache[category];
}

/* --------------------------------------------------------------------------
   3. Generador de look (6 prendas combinables con candado y precio total)
   -------------------------------------------------------------------------- */

function slotHTML(slot, index) {
  const product = state.look[slot.key];
  const isLocked = Boolean(state.locked[slot.key]);
  const delay = index * 55;

  if (!product) {
    return (
      '<article class="slot" data-key="' + slot.key + '">' +
        '<p class="slot-label">' + slot.label + '</p>' +
        '<div class="skeleton"></div>' +
      '</article>'
    );
  }

  const title = esc(product.title || 'Prenda sin título');
  return (
    '<article class="slot ' + (isLocked ? 'locked' : '') + '" data-key="' + slot.key + '" data-aos="fade-up" data-aos-delay="' + delay + '">' +
      '<p class="slot-label">' + slot.label + '</p>' +
      '<div class="img-wrap">' +
        '<img src="' + esc(productImage(product)) + '" alt="' + title + '" loading="lazy" data-id="' + product.id + '">' +
      '</div>' +
      '<div class="slot-info">' +
        '<h3>' + title + '</h3>' +
        '<span class="price">' + money(product.price) + '</span>' +
        '<div class="slot-btns">' +
          '<button type="button" class="mini reroll">↻ Cambiar</button>' +
          '<button type="button" class="mini lock" aria-pressed="' + isLocked + '">' + (isLocked ? '🔒' : '🔓') + '</button>' +
        '</div>' +
      '</div>' +
    '</article>'
  );
}

function renderBoard() {
  $('#board').html(SLOTS.map(slotHTML).join(''));
  const total = Object.values(state.look).reduce(
    (acc, product) => acc + (Number(product.price) || 0),
    0
  );
  $('#look-total').text(money(total));
  refreshAOS();
}

async function rollSlot(slot) {
  const randomCat = slot.cats[Math.floor(Math.random() * slot.cats.length)];
  const list = await getCategoryProducts(randomCat);
  if (!list.length) return;

  const current = state.look[slot.key];
  const options = list.filter(item => !current || item.id !== current.id);
  state.look[slot.key] = options[Math.floor(Math.random() * options.length)] || list[0];
}

async function generateLook() {
  $('#board-msg').prop('hidden', true);
  const unlockedSlots = SLOTS.filter(slot => !state.locked[slot.key]);
  $('#btn-generate').prop('disabled', true).text('Creando…');

  try {
    if (!Object.keys(state.look).length) {
      renderBoard();
    }
    await Promise.all(unlockedSlots.map(rollSlot));
    renderBoard();
    $('.slot:not(.locked)').addClass('pulse');
  } catch (error) {
    $('#board-msg')
      .html(stateBox('error', 'No pudimos conectar con la API. Revisa tu conexión.', true))
      .prop('hidden', false);
  }

  $('#btn-generate').prop('disabled', false).text('✨ Generar look');
}

/* --------------------------------------------------------------------------
   4. Carrusel de destacados (Swiper.js)
   -------------------------------------------------------------------------- */

async function loadFeatured() {
  $('#featured-msg')
    .html(stateBox('load', 'Cargando favoritos…', false))
    .prop('hidden', false);

  try {
    const allProducts = (await Promise.all(CATS.map(getCategoryProducts))).flat();
    const topRated = allProducts
      .sort((a, b) => (Number(b.rating) || 0) - (Number(a.rating) || 0))
      .slice(0, 10);

    // En el carrusel no aplicamos data-aos por tarjeta para evitar cortes en slides laterales
    $('#featured-wrap').html(
      topRated.map(product => '<div class="swiper-slide">' + cardHTML(product, false, 0) + '</div>').join('')
    );
    $('#featured-msg').prop('hidden', true);

    if (featuredSwiper) {
      featuredSwiper.destroy(true, true);
    }

    featuredSwiper = new Swiper('.featured', {
      slidesPerView: 1.4,
      spaceBetween: 14,
      pagination: { el: '.swiper-pagination', clickable: true },
      breakpoints: {
        600: { slidesPerView: 2.4 },
        900: { slidesPerView: 3.4 },
        1200: { slidesPerView: 4.2 }
      }
    });
  } catch (error) {
    $('#featured-msg').html(stateBox('error', 'No se pudieron cargar los favoritos.', true));
  }
}

/* --------------------------------------------------------------------------
   5. Catálogo con búsqueda, filtros por categoría y paginación
   -------------------------------------------------------------------------- */

function cardHTML(product, animate, index) {
  const title = esc(product.title || 'Prenda sin título');
  const brand = esc(product.brand || 'Sin marca');
  const ratingText = product.rating != null ? String(product.rating) : 'Sin valorar';
  const aosAttrs = animate
    ? ' data-aos="fade-up" data-aos-delay="' + ((index % 4) * 65) + '"'
    : '';

  return (
    '<article class="card"' + aosAttrs + '>' +
      '<div class="img-wrap">' +
        '<img src="' + esc(productImage(product)) + '" alt="' + title + '" loading="lazy" data-id="' + product.id + '">' +
      '</div>' +
      '<div class="card-info">' +
        '<h3>' + title + '</h3>' +
        '<span>' + brand + ' · <span title="' + esc(ratingText) + '">' + stars(product.rating) + '</span></span>' +
        '<span class="price">' + money(product.price) + oldPriceHTML(product) + '</span>' +
        '<button type="button" class="mini add" data-id="' + product.id + '">+ Añadir al look</button>' +
      '</div>' +
    '</article>'
  );
}

function renderChips() {
  const categories = ['all', ...CATS];
  $('#chips').html(
    categories
      .map(cat => {
        const active = state.cat === cat && !state.q ? 'active' : '';
        const label = cat === 'all' ? 'Todo' : CAT_NAMES[cat];
        return '<button type="button" class="chip ' + active + '" data-cat="' + cat + '">' + label + '</button>';
      })
      .join('')
  );
}

function renderCatalog(appendMore) {
  const start = appendMore ? state.shown : 0;
  const slice = state.items.slice(start, start + state.step);
  state.shown = start + slice.length;

  const html = slice.map((product, idx) => cardHTML(product, true, idx)).join('');
  if (appendMore) {
    $('#catalog').append(html);
  } else {
    $('#catalog').html(html);
  }

  $('#btn-more').prop('hidden', state.shown >= state.items.length);
  refreshAOS();
}

async function loadCatalog() {
  const requestToken = ++state.token;
  $('#catalog').empty();
  $('#btn-more').prop('hidden', true);
  $('#catalog-msg')
    .html(stateBox('load', 'Buscando prendas…', false))
    .prop('hidden', false);

  try {
    let items;
    if (state.q) {
      const data = await fetchAPI('/products/search?q=' + encodeURIComponent(state.q) + '&limit=0');
      items = (data.products || []).filter(product => CATS.includes(product.category));
    } else if (state.cat === 'all') {
      items = (await Promise.all(CATS.map(getCategoryProducts))).flat();
    } else {
      items = await getCategoryProducts(state.cat);
    }

    // Si mientras tanto el usuario lanzó otra búsqueda, descartamos esta respuesta
    if (requestToken !== state.token) return;

    state.items = items;
    state.shown = 0;

    if (!items.length) {
      const emptyMsg = state.q
        ? '😔 Sin resultados para «' + esc(state.q) + '». Prueba con «dress», «heels» o «ring».'
        : '😔 No hay prendas disponibles en esta categoría ahora mismo.';
      $('#catalog-msg').html(stateBox('empty', emptyMsg, false));
      return;
    }

    $('#catalog-msg').prop('hidden', true);
    renderCatalog(false);
  } catch (error) {
    if (requestToken === state.token) {
      $('#catalog-msg').html(stateBox('error', 'Algo falló al pedir los datos a la API.', true));
    }
  }
}

/* --------------------------------------------------------------------------
   6. Vista de detalle en modal con galería y pestañas
   -------------------------------------------------------------------------- */

function closeModal() {
  $('#modal').fadeOut(150, function () {
    $(this).attr('hidden', true);
  });
}

async function openDetail(id) {
  $('#modal-body').html(
    '<h2 id="m-title" class="sr">Cargando detalle</h2>' +
    stateBox('load', 'Cargando detalle…', false)
  );
  $('#modal').removeAttr('hidden').css('display', 'none').fadeIn(200).css('display', 'flex');

  try {
    const p = await fetchAPI('/products/' + id);
    const title = esc(p.title || 'Prenda sin título');
    const brand = esc(p.brand || 'Sin marca');
    const categoryLabel = esc(CAT_NAMES[p.category] || p.category || 'Moda');
    const images = p.images && p.images.length ? p.images : [productImage(p)];
    const dims = p.dimensions;

    const reviewsHTML =
      p.reviews && p.reviews.length
        ? p.reviews
            .map(
              rev =>
                '<div class="review">' +
                  '<b>' + esc(rev.reviewerName || 'Cliente anónimo') + '</b> ' +
                  '<span class="price">' + stars(rev.rating) + '</span><br>' +
                  esc(rev.comment || 'Sin comentario.') +
                '</div>'
            )
            .join('')
        : '<p>Aún no hay reseñas para esta prenda.</p>';

    const tagsHTML = (p.tags || [])
      .map(tag => '<span class="tag">#' + esc(tag) + '</span>')
      .join('');

    const thumbsHTML = images
      .map(url => '<img src="' + esc(url) + '" alt="Miniatura de ' + title + '">')
      .join('');

    const detailsList = [
      dims ? '<li>Medidas: ' + dims.width + ' × ' + dims.height + ' × ' + dims.depth + ' cm</li>' : '',
      p.weight ? '<li>Peso: ' + p.weight + ' g</li>' : '',
      '<li>' + esc(p.shippingInformation || 'Envío no indicado') + '</li>',
      '<li>' + esc(p.warrantyInformation || 'Garantía no indicada') + '</li>',
      '<li>' + esc(p.returnPolicy || 'Política de devolución no indicada') + '</li>'
    ].join('');

    $('#modal-body').html(
      '<div class="detail">' +
        '<div>' +
          '<img id="m-main" src="' + esc(images[0]) + '" alt="' + title + '">' +
          '<div class="thumbs">' + thumbsHTML + '</div>' +
        '</div>' +
        '<div>' +
          '<p class="slot-label detail-cat">' + categoryLabel + ' · ' + brand + '</p>' +
          '<h2 id="m-title">' + title + '</h2>' +
          '<p class="price detail-price">' + money(p.price) + oldPriceHTML(p) + '</p>' +
          '<p>' + stars(p.rating) + ' <small>' + (p.rating ?? '–') + '</small> · ' + esc(p.availabilityStatus || 'Disponibilidad no indicada') + '</p>' +
          '<div>' + tagsHTML + '</div>' +
          '<div class="tabs">' +
            '<button type="button" class="tab active" data-t="0">Descripción</button>' +
            '<button type="button" class="tab" data-t="1">Detalles</button>' +
            '<button type="button" class="tab" data-t="2">Reseñas</button>' +
          '</div>' +
          '<div class="tab-panel active"><p>' + esc(p.description || 'Sin descripción disponible.') + '</p></div>' +
          '<div class="tab-panel"><ul>' + detailsList + '</ul></div>' +
          '<div class="tab-panel">' + reviewsHTML + '</div>' +
          '<p class="detail-actions"><button type="button" class="btn add" data-id="' + p.id + '">+ Añadir al look</button></p>' +
        '</div>' +
      '</div>'
    );

    window.__detail = p;
  } catch (error) {
    $('#modal-body').html(
      '<h2 id="m-title" class="sr">Error al cargar prenda</h2>' +
      stateBox('error', 'No pudimos cargar este artículo.', false)
    );
  }
}

async function addToLook(id) {
  try {
    const product =
      window.__detail && window.__detail.id == id
        ? window.__detail
        : await fetchAPI('/products/' + id);

    const slot = SLOTS.find(s => s.cats.includes(product.category));
    if (!slot) return;

    state.look[slot.key] = product;
    state.locked[slot.key] = true;
    renderBoard();
    closeModal();
    document.getElementById('look').scrollIntoView({ behavior: 'smooth' });
  } catch (error) {
    $('#board-msg')
      .html(stateBox('error', 'No se pudo añadir la prenda al look. Inténtalo de nuevo.', false))
      .prop('hidden', false);
  }
}

/* --------------------------------------------------------------------------
   7. Inicialización de librerías (AOS, Typed.js) y eventos con jQuery
   -------------------------------------------------------------------------- */

$(function () {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Librería externa 1: animaciones al hacer scroll (AOS)
  if (typeof AOS !== 'undefined') {
    AOS.init({
      duration: 650,
      offset: 60,
      once: true,
      disable: reducedMotion
    });
  }

  // Librería externa 2: efecto máquina de escribir en el hero (Typed.js)
  if (!reducedMotion && typeof Typed !== 'undefined' && $('#typed-text').length) {
    $('#typed-text').text('');
    new Typed('#typed-text', {
      strings: [
        'Looks de fiesta en segundos',
        'Vestidos, tacones y accesorios reales',
        'Tu outfit perfecto para esta noche'
      ],
      typeSpeed: 55,
      backSpeed: 30,
      backDelay: 1800,
      startDelay: 350,
      loop: true
    });
  }

  // Interacción jQuery 1: barra de progreso de scroll, cabecera dinámica y botón "Volver arriba"
  const $header = $('#site-header');
  const $progress = $('#scroll-progress');
  const $backTop = $('#back-top');
  let backTopVisible = false;

  function updateScrollUI() {
    const scrollTop = $(window).scrollTop();
    const docHeight = $(document).height() - $(window).height();
    const pct = docHeight > 0 ? Math.min(100, (scrollTop / docHeight) * 100) : 0;

    $progress.css('width', pct + '%');
    $header.toggleClass('is-scrolled', scrollTop > 40);

    if (scrollTop > 350 && !backTopVisible) {
      backTopVisible = true;
      $backTop.prop('hidden', false).stop(true, true).fadeIn(200);
    } else if (scrollTop <= 350 && backTopVisible) {
      backTopVisible = false;
      $backTop.stop(true, true).fadeOut(200, function () {
        $(this).prop('hidden', true);
      });
    }
  }

  $(window).on('scroll', updateScrollUI);
  updateScrollUI();

  $backTop.on('click', function () {
    window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' });
  });

  // Interacción jQuery 2: menú responsive hamburguesa
  $('.menu-btn').on('click', function () {
    const isOpen = $(this).toggleClass('open').hasClass('open');
    $(this).attr('aria-expanded', isOpen);
    $('.main-nav').stop().slideToggle(250);
  });

  $('.main-nav a').on('click', function () {
    if ($('.menu-btn').is(':visible')) {
      $('.main-nav').slideUp(200);
      $('.menu-btn').removeClass('open').attr('aria-expanded', false);
    }
  });

  $(window).on('resize', function () {
    if (window.innerWidth >= 768) {
      $('.main-nav').removeAttr('style');
    }
  });

  // Interacción jQuery 3: acordeón de tips de estilista
  $('.acc-btn').on('click', function () {
    const isOpen = $(this).attr('aria-expanded') === 'true';
    $('.acc-btn').attr('aria-expanded', false);
    $('.acc-panel').slideUp(200);
    if (!isOpen) {
      $(this).attr('aria-expanded', true);
      $(this).parent().next('.acc-panel').slideDown(250);
    }
  });

  // Interacción jQuery 4: modal de detalle, galería de miniaturas y pestañas
  $(document).on('click', 'img[data-id]', function () {
    openDetail($(this).data('id'));
  });

  $('.modal-close').on('click', closeModal);

  $('#modal').on('click', function (event) {
    if (event.target.id === 'modal') {
      closeModal();
    }
  });

  $(document).on('keydown', function (event) {
    if (event.key === 'Escape') {
      closeModal();
    }
  });

  $(document).on('click', '.tab', function () {
    const index = $(this).data('t');
    $('.tab').removeClass('active').eq(index).addClass('active');
    $('.tab-panel').removeClass('active').eq(index).addClass('active');
  });

  $(document).on('click', '.thumbs img', function () {
    $('#m-main').attr('src', this.src);
  });

  // Eventos del generador de look
  $('#btn-generate').on('click', generateLook);

  $('#board').on('click', '.lock', function () {
    const key = $(this).closest('.slot').data('key');
    state.locked[key] = !state.locked[key];
    renderBoard();
  });

  $('#board').on('click', '.reroll', async function () {
    const key = $(this).closest('.slot').data('key');
    const slot = SLOTS.find(s => s.key === key);
    if (!slot) return;
    try {
      await rollSlot(slot);
      renderBoard();
    } catch (error) {
      $('#board-msg')
        .html(stateBox('error', 'Error de conexión.', true))
        .prop('hidden', false);
    }
  });

  $(document).on('click', '.add', function () {
    addToLook($(this).data('id'));
  });

  // Eventos del catálogo: filtros, búsqueda, paginación y reintento
  $('#chips').on('click', '.chip', function () {
    state.cat = $(this).data('cat');
    state.q = '';
    $('#q').val('');
    renderChips();
    loadCatalog();
  });

  $('#search-form').on('submit', function (event) {
    event.preventDefault();
    state.q = $('#q').val().trim();
    renderChips();
    loadCatalog();
  });

  $('#btn-more').on('click', function () {
    renderCatalog(true);
  });

  $(document).on('click', '.retry', function () {
    generateLook();
    loadFeatured();
    loadCatalog();
  });

  // Arranque inicial de la página
  renderChips();
  renderBoard();
  generateLook();
  loadFeatured();
  loadCatalog();
});

/* GlowNight · datos desde DummyJSON (https://dummyjson.com/docs/products) */
const API = 'https://dummyjson.com';
const PH = 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400"><rect width="400" height="400" fill="#2a1d4d"/><text x="200" y="210" font-size="64" text-anchor="middle" fill="#ff3d9a">✦</text></svg>');
const SLOTS = [
  { key: 'top', label: 'Vestido / Top', cats: ['womens-dresses', 'tops'] },
  { key: 'shoes', label: 'Zapatos', cats: ['womens-shoes'] },
  { key: 'bag', label: 'Bolso', cats: ['womens-bags'] },
  { key: 'jewel', label: 'Joyas', cats: ['womens-jewellery'] },
  { key: 'watch', label: 'Reloj', cats: ['womens-watches'] },
  { key: 'glasses', label: 'Gafas', cats: ['sunglasses'] }
];
const CATS = [...new Set(SLOTS.flatMap(s => s.cats))];
const CAT_NAMES = { 'womens-dresses': 'Vestidos', tops: 'Tops', 'womens-shoes': 'Zapatos', 'womens-bags': 'Bolsos', 'womens-jewellery': 'Joyas', 'womens-watches': 'Relojes', sunglasses: 'Gafas' };
const state = { look: {}, locked: {}, cat: 'all', q: '', items: [], shown: 0, step: 8, token: 0 };
const cache = {};

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = n => (Number(n) || 0).toFixed(2).replace('.', ',') + ' $';
const img = p => p.thumbnail || (p.images && p.images[0]) || PH;
const stars = r => '★'.repeat(Math.round(r || 0)) + '☆'.repeat(5 - Math.round(r || 0));
const old = p => p.discountPercentage > 1 ? `<span class="old">${money(p.price / (1 - p.discountPercentage / 100))}</span>` : '';

async function get(path) {
  const r = await fetch(API + path);
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.json();
}
async function getCat(c) {
  if (!cache[c]) cache[c] = get(`/products/category/${c}`).then(d => d.products).catch(e => { delete cache[c]; throw e; });
  return cache[c];
}
const stateBox = (type, html, retry) => `<div class="state ${type}">${type === 'load' ? '<div class="spinner"></div>' : ''}${html}${retry ? '<br><button class="btn ghost retry">Reintentar</button>' : ''}</div>`;

/* Imagen rota → placeholder */
document.addEventListener('error', e => { if (e.target.tagName === 'IMG' && !e.target.dataset.f) { e.target.dataset.f = 1; e.target.src = PH; } }, true);

/* ---------- LOOK GENERATOR ---------- */
function slotHTML(s) {
  const p = state.look[s.key], lock = state.locked[s.key];
  if (!p) return `<article class="slot" data-key="${s.key}"><p class="slot-label">${s.label}</p><div class="skeleton"></div></article>`;
  return `<article class="slot ${lock ? 'locked' : ''}" data-key="${s.key}">
    <p class="slot-label">${s.label}</p>
    <img src="${esc(img(p))}" alt="${esc(p.title)}" loading="lazy" data-id="${p.id}">
    <div class="slot-info"><h3>${esc(p.title)}</h3><span class="price">${money(p.price)}</span>
      <div class="slot-btns"><button class="mini reroll">↻ Cambiar</button><button class="mini lock" aria-pressed="${!!lock}">${lock ? '🔒' : '🔓'}</button></div></div></article>`;
}
function renderBoard() {
  $('#board').html(SLOTS.map(slotHTML).join(''));
  const t = Object.values(state.look).reduce((a, p) => a + p.price, 0);
  $('#look-total').text(money(t));
}
async function roll(s) {
  const cat = s.cats[Math.floor(Math.random() * s.cats.length)];
  const list = await getCat(cat);
  const cur = state.look[s.key];
  const opts = list.filter(p => !cur || p.id !== cur.id);
  state.look[s.key] = opts[Math.floor(Math.random() * opts.length)] || list[0];
}
async function generate() {
  $('#board-msg').prop('hidden', true);
  const todo = SLOTS.filter(s => !state.locked[s.key]);
  $('#btn-generate').prop('disabled', true).text('Creando…');
  try {
    if (!Object.keys(state.look).length) renderBoard();
    await Promise.all(todo.map(roll));
    renderBoard();
    $('.slot:not(.locked)').addClass('pulse');
  } catch (e) {
    $('#board-msg').html(stateBox('error', 'No pudimos conectar con la API. Revisa tu conexión.', true)).prop('hidden', false);
  }
  $('#btn-generate').prop('disabled', false).text('✨ Generar look');
}

/* ---------- DESTACADOS (Swiper) ---------- */
async function loadFeatured() {
  $('#featured-msg').html(stateBox('load', 'Cargando favoritos…')).prop('hidden', false);
  try {
    const all = (await Promise.all(CATS.map(getCat))).flat().sort((a, b) => b.rating - a.rating).slice(0, 10);
    $('#featured-wrap').html(all.map(p => `<div class="swiper-slide">${card(p)}</div>`).join(''));
    $('#featured-msg').prop('hidden', true);
    new Swiper('.featured', { slidesPerView: 1.4, spaceBetween: 14, pagination: { el: '.swiper-pagination', clickable: true },
      breakpoints: { 600: { slidesPerView: 2.4 }, 900: { slidesPerView: 3.4 }, 1200: { slidesPerView: 4.2 } } });
  } catch (e) { $('#featured-msg').html(stateBox('error', 'No se pudieron cargar los favoritos.', true)); }
}

/* ---------- CATÁLOGO ---------- */
function card(p) {
  return `<article class="card"><img src="${esc(img(p))}" alt="${esc(p.title)}" loading="lazy" data-id="${p.id}">
    <div class="card-info"><h3>${esc(p.title)}</h3><span>${p.brand ? esc(p.brand) + ' · ' : ''}<span title="${p.rating}">${stars(p.rating)}</span></span>
    <span class="price">${money(p.price)}${old(p)}</span><button class="mini add" data-id="${p.id}">+ Añadir al look</button></div></article>`;
}
function chips() {
  $('#chips').html(['all', ...CATS].map(c => `<button class="chip ${state.cat === c && !state.q ? 'active' : ''}" data-cat="${c}">${c === 'all' ? 'Todo' : CAT_NAMES[c]}</button>`).join(''));
}
function renderCatalog(more) {
  const slice = state.items.slice(more ? state.shown : 0, state.shown + (more ? state.step : state.step));
  state.shown = more ? state.shown + slice.length : slice.length;
  const html = slice.map(card).join('');
  more ? $('#catalog').append(html) : $('#catalog').html(html);
  $('#btn-more').prop('hidden', state.shown >= state.items.length);
}
async function loadCatalog() {
  const tk = ++state.token;
  $('#catalog').empty(); $('#btn-more').prop('hidden', true);
  $('#catalog-msg').html(stateBox('load', 'Buscando prendas…')).prop('hidden', false);
  try {
    let items;
    if (state.q) {
      const d = await get(`/products/search?q=${encodeURIComponent(state.q)}&limit=0`);
      items = d.products.filter(p => CATS.includes(p.category));
    } else if (state.cat === 'all') items = (await Promise.all(CATS.map(getCat))).flat();
    else items = await getCat(state.cat);
    if (tk !== state.token) return;
    state.items = items; state.shown = 0;
    if (!items.length) { $('#catalog-msg').html(stateBox('empty', `😔 Sin resultados para «${esc(state.q)}». Prueba con «dress», «heels» o «ring».`)); return; }
    $('#catalog-msg').prop('hidden', true);
    renderCatalog(false);
  } catch (e) { if (tk === state.token) $('#catalog-msg').html(stateBox('error', 'Algo falló al pedir los datos a la API.', true)); }
}

/* ---------- DETALLE (modal + pestañas) ---------- */
async function openDetail(id) {
  $('#modal-body').html(stateBox('load', 'Cargando detalle…'));
  $('#modal').removeAttr('hidden').css('display', 'none').fadeIn(200).css('display', 'flex');
  try {
    const p = await get('/products/' + id);
    const imgs = p.images && p.images.length ? p.images : [img(p)];
    const d = p.dimensions;
    const revs = (p.reviews || []).map(r => `<div class="review"><b>${esc(r.reviewerName)}</b> <span class="price">${stars(r.rating)}</span><br>${esc(r.comment)}</div>`).join('') || '<p>Aún sin reseñas.</p>';
    $('#modal-body').html(`<div class="detail"><div><img id="m-main" src="${esc(imgs[0])}" alt="${esc(p.title)}">
      <div class="thumbs">${imgs.map(u => `<img src="${esc(u)}" alt="">`).join('')}</div></div>
      <div><p class="slot-label" style="padding:0">${esc(CAT_NAMES[p.category] || p.category)}${p.brand ? ' · ' + esc(p.brand) : ''}</p>
      <h2 id="m-title">${esc(p.title)}</h2><p class="price" style="font-size:1.5rem">${money(p.price)}${old(p)}</p>
      <p>${stars(p.rating)} <small>${p.rating ?? '–'}</small> · ${esc(p.availabilityStatus || 'Disponibilidad no indicada')}</p>
      <div>${(p.tags || []).map(t => `<span class="tag">#${esc(t)}</span>`).join('')}</div>
      <div class="tabs"><button class="tab active" data-t="0">Descripción</button><button class="tab" data-t="1">Detalles</button><button class="tab" data-t="2">Reseñas</button></div>
      <div class="tab-panel active"><p>${esc(p.description || 'Sin descripción.')}</p></div>
      <div class="tab-panel"><ul>${d ? `<li>Medidas: ${d.width} × ${d.height} × ${d.depth} cm</li>` : ''}${p.weight ? `<li>Peso: ${p.weight} g</li>` : ''}
        <li>${esc(p.shippingInformation || 'Envío no indicado')}</li><li>${esc(p.warrantyInformation || 'Garantía no indicada')}</li><li>${esc(p.returnPolicy || '')}</li></ul></div>
      <div class="tab-panel">${revs}</div>
      <p style="margin-top:1rem"><button class="btn add" data-id="${p.id}">+ Añadir al look</button></p></div></div>`);
    window.__detail = p;
  } catch (e) { $('#modal-body').html(stateBox('error', 'No pudimos cargar este artículo.')); }
}
async function addToLook(id) {
  const p = (window.__detail && window.__detail.id == id) ? window.__detail : await get('/products/' + id);
  const s = SLOTS.find(s => s.cats.includes(p.category));
  if (!s) return;
  state.look[s.key] = p; state.locked[s.key] = true;
  renderBoard(); $('#modal').fadeOut(150);
  document.getElementById('look').scrollIntoView({ behavior: 'smooth' });
}

/* ---------- jQuery: eventos ---------- */
$(function () {
  AOS.init({ duration: 700, once: true });
  /* 1 · Menú responsive */
  $('.menu-btn').on('click', function () { const o = $(this).toggleClass('open').hasClass('open'); $(this).attr('aria-expanded', o); $('.main-nav').stop().slideToggle(250); });
  $('.main-nav a').on('click', () => { if ($('.menu-btn').is(':visible')) { $('.main-nav').slideUp(200); $('.menu-btn').removeClass('open').attr('aria-expanded', false); } });
  $(window).on('resize', () => { if (innerWidth >= 768) $('.main-nav').removeAttr('style'); });
  /* 2 · Acordeón */
  $('.acc-btn').on('click', function () {
    const open = $(this).attr('aria-expanded') === 'true';
    $('.acc-btn').attr('aria-expanded', false); $('.acc-panel').slideUp(200);
    if (!open) { $(this).attr('aria-expanded', true); $(this).parent().next('.acc-panel').slideDown(250); }
  });
  /* 3 · Modal de detalle y pestañas */
  $(document).on('click', 'img[data-id]', function () { openDetail($(this).data('id')); });
  $('.modal-close').on('click', () => $('#modal').fadeOut(150));
  $('#modal').on('click', e => { if (e.target.id === 'modal') $('#modal').fadeOut(150); });
  $(document).on('keydown', e => { if (e.key === 'Escape') $('#modal').fadeOut(150); });
  $(document).on('click', '.tab', function () { const i = $(this).data('t'); $('.tab').removeClass('active').eq(i).addClass('active'); $('.tab-panel').removeClass('active').eq(i).addClass('active'); });
  $(document).on('click', '.thumbs img', function () { $('#m-main').attr('src', this.src); });
  /* Look */
  $('#btn-generate').on('click', generate);
  $('#board').on('click', '.lock', function () { const k = $(this).closest('.slot').data('key'); state.locked[k] = !state.locked[k]; renderBoard(); });
  $('#board').on('click', '.reroll', async function () { const k = $(this).closest('.slot').data('key'); try { await roll(SLOTS.find(s => s.key === k)); renderBoard(); } catch (e) { $('#board-msg').html(stateBox('error', 'Error de conexión.', true)).prop('hidden', false); } });
  $(document).on('click', '.add', function () { addToLook($(this).data('id')); });
  /* Catálogo: filtros, búsqueda, cargar más (jQuery) */
  $('#chips').on('click', '.chip', function () { state.cat = $(this).data('cat'); state.q = ''; $('#q').val(''); chips(); loadCatalog(); });
  $('#search-form').on('submit', e => { e.preventDefault(); state.q = $('#q').val().trim(); chips(); loadCatalog(); });
  $('#btn-more').on('click', () => renderCatalog(true));
  $(document).on('click', '.retry', () => { generate(); loadFeatured(); loadCatalog(); });
  chips(); renderBoard(); generate(); loadFeatured(); loadCatalog();
});
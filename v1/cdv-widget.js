/*! Compteur de devis - Bretzel.io | widget autonome (Shadow DOM, sans dépendance)
 *
 * Utilisation :
 *   <div data-cdv-widget data-variant="pastille" data-default="3 000">3 000 devis générés</div>
 *   <script src="https://bretzelio.github.io/widgets/v1/cdv-widget.js" defer></script>
 *
 * Attributs (tous optionnels) :
 *   data-variant  "pastille" (défaut) | "carte" | "nombre" (chiffre seul, dans une phrase)
 *   data-field    avec "nombre" : "devis" (défaut) ou "heures"
 *   data-default  valeur affichée si le JSON est injoignable
 *   data-source   URL d'un autre compteur.json
 *
 * Repères simples (sans div) : tout élément portant data-cdv="devis" ou data-cdv="heures"
 * est rempli et animé automatiquement.
 *   data-duration durée de l'animation en ms (défaut 1800)
 *
 * Le contenu texte du div reste visible tant que le widget n'est pas chargé (SEO / secours).
 */
(function () {
  'use strict';
  var script = document.currentScript || (function () {
    var s = document.querySelectorAll('script[src*="cdv-widget"]');
    return s[s.length - 1];
  })();
  var baseSrc = script && script.src ? script.src : location.href;
  var DEFAULT_SOURCE = new URL('../data/compteur.json', baseSrc).href;

  var CSS = [
    ':host{display:block;font-family:Poppins,system-ui,-apple-system,Segoe UI,sans-serif;color:#0b1f26;--y:#ffde59;--t:#005f73}',
    '*{box-sizing:border-box}',
    '.pill{display:inline-flex;align-items:center;gap:.6rem;background:var(--y);border:3px solid #0b1f26;border-radius:999px;padding:.45rem 1.1rem;box-shadow:4px 4px 0 #0b1f26;font-weight:600}',
    '.pill .n{font-size:1.5rem;font-weight:800;color:var(--t);font-variant-numeric:tabular-nums}',
    '.card{display:grid;grid-template-columns:repeat(3,1fr);gap:1rem;text-align:center}',
    '.item{background:#fff;border:3px solid #0b1f26;border-radius:14px;padding:1.1rem .8rem;box-shadow:5px 5px 0 #0b1f26}',
    '.item:nth-child(1){background:var(--y)}',
    '.item .n{display:block;font-size:2.2rem;font-weight:800;line-height:1.1;color:var(--t);font-variant-numeric:tabular-nums}',
    '.item .l{display:block;margin-top:.3rem;font-size:.9rem;font-weight:500}',
    '@media(max-width:560px){.card{grid-template-columns:1fr}}',
    '@media(prefers-reduced-motion:reduce){*{transition:none!important}}'
  ].join('');

  var fmt = new Intl.NumberFormat('fr-FR');
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  function animate(el, from, to, duration) {
    if (reduce || from === to) { el.textContent = fmt.format(to); return; }
    var t0 = null;
    function step(ts) {
      if (t0 === null) t0 = ts;
      var p = Math.min((ts - t0) / duration, 1);
      var e = 1 - Math.pow(1 - p, 3);
      el.textContent = fmt.format(Math.round(from + (to - from) * e));
      if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  function formatDate(iso) {
    var d = new Date(iso);
    return isNaN(d) ? '' : d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
  }

  function build(host, data, fallback) {
    var variant = host.getAttribute('data-variant') || 'pastille';
    var duration = parseInt(host.getAttribute('data-duration'), 10) || 1800;
    var end = data ? Number(data.endValue) : parseInt(String(fallback).replace(/\D/g, ''), 10) || 0;
    var start = data && data.startValue != null ? Number(data.startValue) : 0;
    var heures = data && data.heures != null ? Number(data.heures) : null;
    var startHeures = data && data.startHeures != null ? Number(data.startHeures) : 0;
    var date = data && data.maj ? formatDate(data.maj) : '';

    var root = host.__cdvRoot || host.attachShadow({ mode: 'open' });
    host.__cdvRoot = root;
    var html = '<style>' + CSS + '</style>';
    if (variant === 'nombre') {
      var field = host.getAttribute('data-field') === 'heures' ? 'heures' : 'devis';
      if (field === 'heures') {
        end = heures != null ? heures : end;
        start = startHeures;
      }
      html = '<style>:host{display:inline;font:inherit;color:inherit}</style><span data-k="' + field + '">0</span>';
    } else if (variant === 'carte') {
      html += '<div class="card">' +
        '<div class="item"><span class="n" data-k="devis">0</span><span class="l">devis générés</span></div>' +
        (heures != null ? '<div class="item"><span class="n" data-k="heures">0</span><span class="l">heures gagnées</span></div>' : '') +
        (date ? '<div class="item"><span class="n" style="font-size:1.2rem">' + date + '</span><span class="l">dernière mise à jour</span></div>' : '') +
        '</div>';
    } else {
      html += '<span class="pill"><span class="n" data-k="devis">0</span><span>devis générés</span></span>';
    }
    root.innerHTML = html;
    host.setAttribute('data-cdv-ready', '');
    var seen = false;
    function run() {
      if (seen) return; seen = true;
      var d = root.querySelector('[data-k="devis"]');
      if (d) animate(d, start, end, duration);
      var h = root.querySelector('[data-k="heures"]');
      if (h) animate(h, variant === 'nombre' ? start : startHeures, variant === 'nombre' ? end : heures, duration);
    }
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (es) {
        if (es[0].isIntersecting) { io.disconnect(); run(); }
      }, { threshold: 0.3 });
      io.observe(host);
    } else run();
  }

  function init(host) {
    var fallback = host.getAttribute('data-default') || '';
    var src = host.getAttribute('data-source') || DEFAULT_SOURCE;
    fetch(src, { cache: 'no-cache' })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (d) {
        if (typeof d.endValue !== 'number') throw new Error('format');
        build(host, d, fallback);
      })
      .catch(function () {
        if (fallback) build(host, null, fallback);
      });
  }

  // Repères simples déjà présents dans une page : <strong data-cdv="devis">, data-cdv="heures"
  // Le texte du repère est animé directement (pas de Shadow DOM), valeur de secours si le JSON échoue.
  var PLAIN_FALLBACK = { devis: 60000, heures: 15000 };
  // Le suivi se fait en mémoire et non dans un attribut : l'éditeur Odoo enregistrait l'attribut dans la page,
  // et le compteur restait alors figé.
  var done = new WeakSet();
  function initPlain(el) {
    if (done.has(el)) return;
    done.add(el);
    var field = el.getAttribute('data-cdv') || 'devis';
    var duration = parseInt(el.getAttribute('data-duration'), 10) || 1800;
    var src = el.getAttribute('data-source') || DEFAULT_SOURCE;
    fetch(src, { cache: 'no-cache' })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (d) {
        var end = field === 'heures' ? Number(d.heures) : Number(d.endValue);
        var start = field === 'heures' ? (d.startHeures != null ? Number(d.startHeures) : 0) : (d.startValue != null ? Number(d.startValue) : 0);
        if (!isFinite(end)) throw new Error('format');
        el.textContent = fmt.format(start);
        if ('IntersectionObserver' in window) {
          var io = new IntersectionObserver(function (es) {
            if (es[0].isIntersecting) { io.disconnect(); animate(el, start, end, duration); }
          }, { threshold: 0.3 });
          io.observe(el);
        } else animate(el, start, end, duration);
      })
      .catch(function () { el.textContent = fmt.format(PLAIN_FALLBACK[field]); });
  }

  function boot() {
    var hosts = document.querySelectorAll('[data-cdv-widget]:not([data-cdv-ready])');
    Array.prototype.forEach.call(hosts, init);
    // Le chiffre en gras d'une phrase .cdv-counter est aussi rempli, même si l'éditeur a retiré son repère
    var plain = document.querySelectorAll('[data-cdv="devis"], [data-cdv="heures"], .cdv-counter strong:not([data-cdv])');
    Array.prototype.forEach.call(plain, initPlain);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();

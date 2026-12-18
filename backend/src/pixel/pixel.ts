/**
 * Script do pixel servido em GET /pixel.js.
 * Uso no site:  <script async src="https://SEU-DOMINIO/pixel.js" data-key="SUA_CHAVE"></script>
 * - guarda UTMs e click IDs (30 dias, último clique),
 * - envia PageView automaticamente,
 * - expõe window.openutm.track('Lead', {...}),
 * - acrescenta UTMs + sck=<visitante> aos links para outros domínios (checkout),
 *   para que o webhook de vendas consiga atribuir a venda.
 */
export const pixelScript = (endpoint: string) => `(function(){
  if (window.openutm && window.openutm.loaded) return;
  var ENDPOINT = ${JSON.stringify(endpoint)};
  var s = document.currentScript || document.querySelector('script[data-key][src*="pixel.js"]');
  var KEY = (s && s.getAttribute('data-key')) || (s && new URL(s.src).searchParams.get('k')) || '';
  if (!KEY) { console.warn('[openutm] data-key em falta'); return; }
  var PARAMS = ['utm_source','utm_medium','utm_campaign','utm_content','utm_term','utm_id','fbclid','gclid','ttclid','kwai_click_id','src','sck'];
  var TTL = 30*24*3600*1000;
  function get(k){ try { var v = JSON.parse(localStorage.getItem(k)||'null'); return v && v.e > Date.now() ? v.v : null; } catch(e){ return null; } }
  function set(k,v){ try { localStorage.setItem(k, JSON.stringify({v:v, e:Date.now()+TTL})); } catch(e){} }
  function uid(){ return (crypto && crypto.randomUUID) ? crypto.randomUUID() : Date.now().toString(36)+Math.random().toString(36).slice(2); }
  var vid = get('otm_vid'); if (!vid) { vid = uid(); } set('otm_vid', vid);
  var q = new URLSearchParams(location.search), fresh = {}, has = false;
  PARAMS.forEach(function(p){ var v = q.get(p); if (v) { fresh[p] = v; has = true; } });
  var utm = has ? fresh : (get('otm_utm') || {});
  if (has) set('otm_utm', fresh);
  function send(name, data, eventId){
    var body = JSON.stringify({ key: KEY, eventName: name, eventId: eventId || uid(), visitorId: vid, url: location.href,
      referrer: document.referrer || undefined, utm: utm, clickId: utm.fbclid || utm.gclid || utm.ttclid || utm.kwai_click_id, data: data || {} });
    try {
      if (navigator.sendBeacon && navigator.sendBeacon(ENDPOINT, new Blob([body], {type:'text/plain'}))) return;
    } catch(e){}
    fetch(ENDPOINT, { method:'POST', body: body, keepalive: true, headers: {'Content-Type':'text/plain'} }).catch(function(){});
  }
  function decorate(a){
    try {
      var u = new URL(a.href, location.href);
      if (!/^https?:$/.test(u.protocol) || u.host === location.host) return;
      Object.keys(utm).forEach(function(k){ if (!u.searchParams.has(k)) u.searchParams.set(k, utm[k]); });
      if (!u.searchParams.has('sck')) u.searchParams.set('sck', vid);
      a.href = u.toString();
    } catch(e){}
  }
  function decorateAll(){ Array.prototype.forEach.call(document.querySelectorAll('a[href]'), decorate); }
  document.addEventListener('click', function(ev){ var a = ev.target && ev.target.closest && ev.target.closest('a[href]'); if (a) decorate(a); }, true);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', decorateAll); else decorateAll();
  window.openutm = { loaded: true, visitorId: vid, utm: utm, track: send };
  send('PageView');
})();`;

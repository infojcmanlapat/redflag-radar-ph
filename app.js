(function(){
  var BASE = document.documentElement.getAttribute('data-base') || '';
  var KEY = 'redflag_radar_cart_v1';
  var REF_KEY = 'redflag_radar_order_ref_v1';
  var CUR = '₱';

  var CATALOG_DATA = JSON.parse(document.getElementById('catalog-data').textContent);
  var CATALOG = CATALOG_DATA.items;
  var ALIASES = CATALOG_DATA.aliases || {};

  function catalogItem(id){
    return Object.prototype.hasOwnProperty.call(CATALOG, id) ? CATALOG[id] : null;
  }
  function currentItem(id, qty, old){
    old = old || {};
    var c = catalogItem(id);
    qty = Math.floor(Number(qty));
    if(!isFinite(qty) || qty < 1) qty = 1;
    if(!c){
      return { id: String(id || ''), title: String(old.title || 'Unavailable item'), subtitle: '', cover: '', price: null, qty: qty, unavailable: true };
    }
    var it = { id: id, title: c.title, subtitle: c.subtitle || '', cover: c.cover || '', price: c.price, qty: qty };
    if(c.regular != null && c.regular > c.price) it.regular = c.regular;
    return it;
  }
  function readCart(){
    try{
      var raw = localStorage.getItem(KEY);
      return raw || '';
    }catch(e){ return ''; }
  }
  // Always use the current catalog, never prices saved in an older cart.
  function loadCart(){
    var raw = readCart();
    var arr = [];
    try{ arr = raw ? JSON.parse(raw) : []; }catch(e){ arr = []; }
    if(!Array.isArray(arr)) arr = [];
    var out = [];
    arr.forEach(function(it){
      if(!it || typeof it !== 'object') return;
      var id = String(it.id || '');
      if(Object.prototype.hasOwnProperty.call(ALIASES, id)) id = ALIASES[id];
      var cur = currentItem(id, it.qty, it);
      var found = out.find(function(x){ return x.id === cur.id; });
      if(found) found.qty += cur.qty;
      else out.push(cur);
    });
    if(raw){
      var fresh = JSON.stringify(out);
      if(fresh !== raw){
        try{ localStorage.setItem(KEY, fresh); }catch(e){}
      }
    }
    return out;
  }
  function saveCart(items){
    try{ localStorage.setItem(KEY, JSON.stringify(items)); }catch(e){}
    badge();
    document.dispatchEvent(new CustomEvent('cart:change'));
  }
  function countCart(items){
    return (items || loadCart()).reduce(function(s, it){ return s + (Number(it.qty) || 1); }, 0);
  }
  function fmtPrice(p){
    if(p === null || p === undefined || p === '' || isNaN(Number(p))) return 'Unavailable';
    return CUR + Number(p).toLocaleString('en-PH', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  }
  function hasUnpriced(items){
    return items.some(function(it){ return it.price === null || it.price === undefined || it.price === '' || isNaN(Number(it.price)); });
  }
  function calcTotal(items){
    if(!items.length || hasUnpriced(items)) return null;
    return items.reduce(function(s, it){ return s + Number(it.price) * (Number(it.qty) || 1); }, 0);
  }
  function toast(text){
    var el = document.getElementById('toast');
    if(!el) return;
    el.textContent = text;
    el.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(function(){ el.classList.remove('show'); }, 2600);
  }
  function badge(){
    var n = countCart();
    document.querySelectorAll('[data-cartcount]').forEach(function(b){
      b.textContent = String(n);
      b.setAttribute('data-n', String(n));
    });
    document.querySelectorAll('[data-cartbtn]').forEach(function(a){
      a.setAttribute('aria-label', 'Cart, ' + n + (n === 1 ? ' item' : ' items'));
    });
  }
  function addToCart(item){
    if(!catalogItem(item.id)) return;
    var items = loadCart();
    var found = items.find(function(x){ return x.id === item.id; });
    if(found){ found.qty = (Number(found.qty) || 1) + 1; }
    else { items.push(currentItem(item.id, 1)); }
    saveCart(items);
    toast('Added “' + CATALOG[item.id].title + '” to cart');
  }

  function regularTotal(items){
    return items.reduce(function(s, it){
      return s + Number(it.regular != null ? it.regular : it.price) * (Number(it.qty) || 1);
    }, 0);
  }
  function priceHTML(price, regular, qty){
    qty = Number(qty) || 1;
    if(price === null || price === undefined) return 'Unavailable';
    var h = '<span class="price-now">' + fmtPrice(Number(price) * qty) + '</span>';
    if(CATALOG_DATA.christmas && regular != null && regular > price){
      h = '<span class="price-wrap">' + h + ' <del class="price-old" aria-label="Regular price ' + fmtPrice(Number(regular) * qty) + '">' + fmtPrice(Number(regular) * qty) + '</del></span>';
    }
    return h;
  }
  function savingsTotals(items, total){
    if(total === null || !CATALOG_DATA.christmas) return '';
    var reg = regularTotal(items);
    if(reg <= total) return '';
    return '<div class="sum-row"><span>Regular price</span><del class="price-old">' + fmtPrice(reg) + '</del></div>' +
      '<div class="sum-row"><span class="xmas-label">Christmas Price</span><strong>You save ' + fmtPrice(reg - total) + '</strong></div>';
  }

  // Mobile nav
  var mbtn = document.getElementById('menubtn');
  var mnav = document.getElementById('mnav');
  if(mbtn && mnav){
    mbtn.addEventListener('click', function(){
      var open = mnav.classList.toggle('open');
      mbtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
  }

  // Intro modal
  var introModal = document.getElementById('intromodal');
  document.querySelectorAll('[data-open-intro]').forEach(function(b){
    b.addEventListener('click', function(){
      if(introModal){ introModal.classList.add('open'); }
    });
  });
  if(introModal){
    introModal.addEventListener('click', function(e){
      if(e.target === introModal || e.target.hasAttribute('data-close-intro')){
        introModal.classList.remove('open');
      }
    });
    document.addEventListener('keydown', function(e){
      if(e.key === 'Escape') introModal.classList.remove('open');
    });
  }

  // Add-to-cart buttons
  document.addEventListener('click', function(e){
    var btn = e.target.closest('[data-add]');
    if(!btn) return;
    e.preventDefault();
    addToCart({ id: btn.getAttribute('data-id') || '' });
  });

  // Catalog filter & search on /ebooks/
  var catalogEl = document.getElementById('catalog');
  if(catalogEl){
    var activePart = 'all';
    var qInput = document.getElementById('catalog-search');
    var cards = Array.prototype.slice.call(catalogEl.querySelectorAll('[data-book-card]'));
    var tabs = Array.prototype.slice.call(document.querySelectorAll('[data-part-tab]'));
    var emptyEl = document.getElementById('catalog-empty');
    var countEl = document.getElementById('catalog-count');

    function applyFilter(){
      var q = (qInput ? qInput.value : '').trim().toLowerCase();
      var shown = 0;
      cards.forEach(function(c){
        var p = c.getAttribute('data-part') || '';
        var hay = (c.getAttribute('data-search') || '').toLowerCase();
        var okPart = (activePart === 'all' || p === activePart);
        var okQ = (!q || hay.indexOf(q) !== -1);
        var vis = okPart && okQ;
        c.hidden = !vis;
        if(vis) shown++;
      });
      document.querySelectorAll('[data-catalog-bundle]').forEach(function(panel){
        panel.hidden = panel.getAttribute('data-catalog-bundle') !== activePart;
      });
      if(emptyEl) emptyEl.hidden = shown > 0;
      if(countEl) countEl.textContent = shown + (shown === 1 ? ' title shown' : ' titles shown');
    }

    tabs.forEach(function(t){
      t.addEventListener('click', function(){
        activePart = t.getAttribute('data-part-tab') || 'all';
        tabs.forEach(function(x){ x.setAttribute('aria-pressed', x === t ? 'true' : 'false'); });
        applyFilter();
      });
    });
    if(qInput) qInput.addEventListener('input', applyFilter);

    try{
      var params = new URLSearchParams(window.location.search);
      var qp = params.get('part');
      if(qp){
        var matchTab = tabs.find(function(x){ return x.getAttribute('data-part-tab') === qp; });
        if(matchTab){
          activePart = qp;
          tabs.forEach(function(x){ x.setAttribute('aria-pressed', x === matchTab ? 'true' : 'false'); });
        }
      }
    }catch(e){}
    applyFilter();
  }

  // Cart page
  var cartPage = document.getElementById('cartpage');
  if(cartPage){
    function renderCart(){
      var items = loadCart();
      if(!items.length){
        cartPage.innerHTML = '<div class="empty-box"><h2 class="hf">Your cart is empty</h2><p style="color:var(--muted);margin:8px 0 22px">Explore the 80-book series or pick a Part bundle to get started.</p><a class="btn btn-primary" href="' + BASE + '/ebooks/">Browse Ebooks →</a></div>';
        return;
      }
      var total = calcTotal(items);
      var rows = items.map(function(it){
        var cov = it.cover ? '<img src="' + it.cover + '" alt="">' : '<div style="width:72px;height:96px;background:var(--surface);border-radius:8px"></div>';
        var linePrice = it.price === null || it.price === undefined ? 'Unavailable' : fmtPrice(Number(it.price) * (Number(it.qty) || 1));
        return '<div class="cart-item" data-cid="' + it.id + '">' + cov +
          '<div><h3>' + esc(it.title) + '</h3>' +
          (it.subtitle ? '<div class="sub">' + esc(it.subtitle) + '</div>' : '') +
          '<div class="sub" style="margin-top:4px;color:var(--burgundy);font-weight:600">' + priceHTML(it.price, it.regular, 1) + '</div>' +
          (it.regular != null ? '<span class="xmas-label">Christmas Price</span>' : '') +
          (it.unavailable ? '<div class="sub">This item is no longer available. Please remove it.</div>' : '') + '</div>' +
          '<div class="cart-item-r">' +
            '<div class="qty"><button type="button" data-qdec="' + it.id + '" aria-label="Decrease quantity">−</button><span>' + (Number(it.qty) || 1) + '</span><button type="button" data-qinc="' + it.id + '" aria-label="Increase quantity">+</button></div>' +
            '<div style="font-weight:700;font-size:14.5px">' + linePrice + '</div>' +
            '<button type="button" class="rmbtn" data-qrm="' + it.id + '">Remove</button>' +
          '</div></div>';
      }).join('');
      var sumLabel = total === null ? 'Unavailable' : fmtPrice(total);
      cartPage.innerHTML = '<div class="cart-wrap">' +
        '<div class="cart-list">' + rows + '</div>' +
        '<aside class="cart-sum">' +
          '<h2>Order Summary</h2>' +
          '<div class="sum-row"><span>Items</span><strong>' + countCart(items) + '</strong></div>' +
          '<div class="sum-row"><span>Format</span><strong>PDF</strong></div>' +
          savingsTotals(items, total) +
          '<div class="sum-row total"><span>Total</span><span>' + sumLabel + '</span></div>' +
          '<a class="btn btn-primary" style="width:100%;margin-top:16px" href="' + BASE + '/checkout/">Proceed to Checkout →</a>' +
          '<a class="btn btn-outline" style="width:100%;margin-top:10px" href="' + BASE + '/ebooks/">Continue Browsing</a>' +
        '</aside></div>';
    }
    cartPage.addEventListener('click', function(e){
      var inc = e.target.getAttribute('data-qinc');
      var dec = e.target.getAttribute('data-qdec');
      var rm = e.target.getAttribute('data-qrm');
      if(!inc && !dec && !rm) return;
      var items = loadCart();
      if(inc){
        var a = items.find(function(x){ return x.id === inc; });
        if(a) a.qty = (Number(a.qty) || 1) + 1;
      } else if(dec){
        var b = items.find(function(x){ return x.id === dec; });
        if(b){
          b.qty = (Number(b.qty) || 1) - 1;
          if(b.qty <= 0) items = items.filter(function(x){ return x.id !== dec; });
        }
      } else if(rm){
        items = items.filter(function(x){ return x.id !== rm; });
      }
      saveCart(items);
      renderCart();
    });
    renderCart();
  }

  function esc(s){
    return String(s || '').replace(/[&<>"']/g, function(c){
      return ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c];
    });
  }

  // Order reference RR-YYYYMMDD-XXXX (Asia/Manila)
  function orderRef(){
    try{
      var s = sessionStorage.getItem(REF_KEY);
      if(s && /^RR-\d{8}-[A-Z0-9]{4}$/.test(s)) return s;
    }catch(e){}
    var day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Manila', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()).replace(/-/g, '');
    var chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    var x = '', buf = new Uint8Array(4);
    (window.crypto || window.msCrypto).getRandomValues(buf);
    for(var i = 0; i < 4; i++) x += chars[buf[i] % chars.length];
    var r = 'RR-' + day + '-' + x;
    try{ sessionStorage.setItem(REF_KEY, r); }catch(e){}
    return r;
  }

  // Thanks page clears cart
  if(document.getElementById('thankspage')){
    try{
      localStorage.removeItem(KEY);
      sessionStorage.removeItem(REF_KEY);
    }catch(e){}
    badge();
    document.dispatchEvent(new CustomEvent('cart:change'));
  }

  // Checkout page (full strshop QR payment processor)
  var coRoot = document.getElementById('checkoutpage');
  if(coRoot){
    var MAX = 5 * 1024 * 1024;
    var ACCEPT = { 'image/jpeg': 1, 'image/png': 1, 'image/webp': 1, 'image/jpg': 1 };
    var f = document.getElementById('coform');
    var msg = document.getElementById('coMsg');
    var btn = document.getElementById('pay');
    var file = document.getElementById('slip');
    var prev = document.getElementById('slipprev');
    var ferr = document.getElementById('sliperr');
    var refEl = document.getElementById('oref');
    var amtEl = document.getElementById('oamt');
    var sumBox = document.getElementById('cosummary');
    var pwarn = document.getElementById('pricewarn');
    var fileOk = false, prevUrl = null, ref = orderRef();

    if(refEl) refEl.textContent = ref;
    var foref = document.getElementById('foref');
    if(foref) foref.value = ref;

    function currentMethod(){
      var on = document.querySelector('.paymethod[aria-selected="true"]') || document.querySelector('.paymethod');
      if(!on) return { id:'', label:'', qr:'', note:'', download:'', openUrl:'', openLabel:'' };
      return {
        id: on.getAttribute('data-method') || '',
        label: on.getAttribute('data-label') || on.textContent.trim(),
        qr: on.getAttribute('data-qr') || '',
        note: on.getAttribute('data-note') || '',
        download: on.getAttribute('data-download') || '',
        openUrl: on.getAttribute('data-open-url') || '',
        openLabel: on.getAttribute('data-open-label') || ''
      };
    }
    function applyMethod(b){
      document.querySelectorAll('.paymethod').forEach(function(x){
        x.setAttribute('aria-selected', x === b ? 'true' : 'false');
      });
      var m = currentMethod();
      var img = document.getElementById('payqr');
      var save = document.getElementById('saveqr');
      var note = document.getElementById('paynote');
      var hid = document.getElementById('fomethod');
      var openp = document.getElementById('openpay');
      if(img && m.qr){
        img.src = m.qr;
        img.alt = m.label + ' QR code. Scan to pay. ' + (m.note || 'Transfer fees may apply.');
      }
      if(save && m.qr){
        save.href = m.qr;
        save.setAttribute('download', m.download || ('redflag-radar-' + m.id + '-qr.png'));
      }
      if(note){
        note.textContent = m.note || '';
        note.hidden = !m.note;
      }
      if(openp){
        if(m.openUrl){
          openp.href = m.openUrl;
          openp.textContent = m.openLabel || ('Open in ' + m.label);
          openp.hidden = false;
        } else {
          openp.removeAttribute('href');
          openp.hidden = true;
        }
      }
      if(hid) hid.value = m.label;
    }
    document.querySelectorAll('.paymethod').forEach(function(b){
      b.addEventListener('click', function(){ applyMethod(b); });
    });

    function val(id){ var e = document.getElementById(id); return (e && e.value || '').trim(); }
    function digitsPlus(s){ return String(s || '').trim().replace(/[\s\-()]/g, ''); }
    function validEmail(s){ return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s); }
    function emailsMatch(){
      var a = val('em'), b = val('em2');
      return !!a && !!b && a.toLowerCase() === b.toLowerCase();
    }
    function validMobile(raw){
      var s = digitsPlus(raw);
      if(/^09\d{9}$/.test(s)) return true;
      if(/^\+639\d{9}$/.test(s)) return true;
      if(/^\+\d{7,15}$/.test(s)) return true;
      return false;
    }
    function setFileErr(t){
      if(!ferr) return;
      if(!t){ ferr.hidden = true; ferr.textContent = ''; return; }
      ferr.hidden = false; ferr.textContent = t;
    }

    var giftChk = document.getElementById('isgift');
    function applyGift(){
      var gb = document.getElementById('giftfields');
      if(!giftChk || !gb) return;
      var on = giftChk.checked;
      gb.hidden = !on;
      ['gnm','gem','gmsg'].forEach(function(id){
        var e = document.getElementById(id);
        if(e){ e.disabled = !on; if(id !== 'gmsg') e.required = on; }
      });
    }
    if(giftChk){
      giftChk.addEventListener('change', function(){ applyGift(); checkReady(); });
      applyGift();
    }

    if(file){
      file.addEventListener('change', function(){
        if(prevUrl){ URL.revokeObjectURL(prevUrl); prevUrl = null; }
        var fl = file.files && file.files[0];
        if(!fl){
          fileOk = false;
          if(prev){ prev.hidden = true; prev.removeAttribute('src'); }
          setFileErr('');
          checkReady();
          return;
        }
        var extOk = /\.(jpe?g|png|webp)$/i.test(fl.name || '');
        if(!ACCEPT[fl.type] && !extOk){
          fileOk = false;
          if(prev){ prev.hidden = true; prev.removeAttribute('src'); }
          setFileErr('Please upload a JPG, PNG, or WebP screenshot.');
          checkReady();
          return;
        }
        if(fl.size > MAX){
          fileOk = false;
          if(prev){ prev.hidden = true; prev.removeAttribute('src'); }
          setFileErr('File is over 5 MB. Please upload a smaller screenshot.');
          checkReady();
          return;
        }
        fileOk = true;
        setFileErr('');
        if(prev){
          prevUrl = URL.createObjectURL(fl);
          prev.src = prevUrl;
          prev.hidden = false;
        }
        checkReady();
      });
    }

    function renderSummary(){
      var items = loadCart();
      var total = calcTotal(items);
      var unpriced = !items.length || hasUnpriced(items);
      if(amtEl) amtEl.textContent = !items.length ? '—' : (total === null ? 'Unavailable' : fmtPrice(total));
      var fotot = document.getElementById('fotot');
      var foitems = document.getElementById('foitems');
      if(fotot) fotot.value = total === null ? 'Unavailable' : fmtPrice(total);
      if(foitems){
        foitems.value = items.map(function(it){
          return it.title + ' x' + (it.qty || 1) + ' (' + fmtPrice(it.price) + ')';
        }).join('\n');
      }
      if(pwarn){
        if(!items.length){
          pwarn.hidden = false;
          pwarn.textContent = 'Your cart is empty. Add an eBook or bundle first before completing your order.';
        } else if(unpriced){
          pwarn.hidden = false;
          pwarn.textContent = 'An item in your cart is no longer available. Please remove it from your cart to complete your order.';
        } else {
          pwarn.hidden = true;
        }
      }
      if(sumBox){
        if(!items.length){
          sumBox.innerHTML = '<h2>Order Summary</h2><p class="note">No items in cart yet. <a href="' + BASE + '/ebooks/" style="color:var(--burgundy);text-decoration:underline">Browse eBooks →</a></p>';
        } else {
          var listHtml = items.map(function(it){
            return '<div class="cosum-item"><span>' + esc(it.title) + ' × ' + (it.qty || 1) + '</span><strong>' + priceHTML(it.price, it.regular, it.qty || 1) + '</strong></div>';
          }).join('');
          sumBox.innerHTML = '<h2>Order Summary</h2>' + listHtml +
            '<div class="cosum-savings">' + savingsTotals(items, total) + '</div>' +
            '<div class="cosum-total"><span>Total</span><span>' + (total === null ? 'Unavailable' : fmtPrice(total)) + '</span></div>';
        }
      }
      checkReady();
    }

    function checkReady(){
      if(!f || !btn) return false;
      var items = loadCart();
      var pricedOk = items.length > 0 && !hasUnpriced(items);
      var nm = val('nm'), em = val('em'), em2 = val('em2'), mob = val('mob');
      var emOk = validEmail(em), match = emailsMatch(), mobOk = validMobile(mob);
      var em2err = document.getElementById('em2err');
      if(em2err){
        if(em2 && !match){ em2err.hidden = false; em2err.textContent = 'Emails do not match.'; }
        else { em2err.hidden = true; em2err.textContent = ''; }
      }
      var moberr = document.getElementById('moberr');
      if(moberr){
        if(mob && !mobOk){ moberr.hidden = false; moberr.textContent = 'Enter a PH mobile (09… or +63 9…) or international number (+…).'; }
        else { moberr.hidden = true; moberr.textContent = ''; }
      }
      var giftOk = true;
      if(giftChk && giftChk.checked){
        giftOk = !!val('gnm') && validEmail(val('gem'));
      }
      var ready = pricedOk && !!nm && emOk && match && mobOk && giftOk && fileOk;
      btn.disabled = !ready;
      return ready;
    }

    ['nm','em','em2','mob','gnm','gem','gmsg'].forEach(function(id){
      var e = document.getElementById(id);
      if(e) e.addEventListener('input', checkReady);
    });

    if(f){
      f.addEventListener('submit', function(e){
        renderSummary();
        if(!checkReady()){
          e.preventDefault();
          if(msg){ msg.hidden = false; msg.textContent = 'Please complete all required fields and upload your payment screenshot.'; }
          return;
        }
        if(foref) foref.value = ref;
      });
    }

    renderSummary();
    document.addEventListener('cart:change', renderSummary);
  }

  // Refresh prices if the page is restored from history or the cart changes in another tab.
  function refreshCartViews(){
    badge();
    if(cartPage) renderCart();
    document.dispatchEvent(new CustomEvent('cart:change'));
  }
  window.addEventListener('pageshow', function(e){ if(e.persisted) refreshCartViews(); });
  window.addEventListener('storage', function(e){ if(e.key === KEY) refreshCartViews(); });

  badge();
})();

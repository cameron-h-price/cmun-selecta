// Shared by every page of cmunselecta.com. Each block does nothing on a page without its section.

// Sections filled from a file appear after the page has loaded: jump to the linked one again
function keepAnchor() {
  var target = location.hash && document.getElementById(location.hash.slice(1));
  if (target) target.scrollIntoView();
}

// Menu: mark the page you're on
(function () {
  var here = location.pathname.replace(/index\.html$/, '').replace(/\/?$/, '/');
  document.querySelectorAll('.nav-links a').forEach(function (a) {
    if (a.getAttribute('href') === here) a.setAttribute('aria-current', 'page');
  });
})();

// Homepage, latest episode: video (click to play) + that week's links, from the newest card in
// "Past Weeks" on /mixes/ (the Selecta Watch adds one each week). If that can't be read, the
// links to the YouTube channel stay.
(function () {
  if (!document.getElementById('latest')) return;
  fetch('/mixes/', { cache: 'no-cache' })
    .then(function (r) { return r.ok ? r.text() : ''; })
    .then(function (html) {
      var doc = new DOMParser().parseFromString(html, 'text/html');
      showLatest(doc.querySelectorAll('.selections-grid .selections-item'));
    })
    .catch(function () { /* mixes page not reachable: the channel links stay */ });

  function ytId(href) {
    var m = /youtu\.be\/([\w-]{11})/.exec(href) || /[?&]v=([\w-]{11})/.exec(href);
    return m ? m[1] : '';
  }
  function showLatest(cards) {
    var newest = null, vid = '';
    for (var i = 0; i < cards.length && !vid; i++) {
      var yt = cards[i].querySelector('a[href*="youtu"]');
      if (yt && (vid = ytId(yt.href))) newest = cards[i];
    }
    if (!newest) return;
    var week = newest.querySelector('.week-label');
    if (week) document.querySelector('.latest-title').textContent = 'CmunSelections ' + week.textContent.trim();
    var box = document.querySelector('.latest-video');
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.setAttribute('aria-label', 'Play the latest CmunSelections mix');
    var img = document.createElement('img');
    img.alt = '';
    img.src = 'https://i.ytimg.com/vi/' + vid + '/maxresdefault.jpg';
    img.onerror = function () { this.onerror = null; this.src = 'https://i.ytimg.com/vi/' + vid + '/hqdefault.jpg'; };
    var play = document.createElement('span');
    play.className = 'play';
    play.innerHTML = '<i class="fa-solid fa-play"></i>';
    btn.appendChild(img);
    btn.appendChild(play);
    btn.addEventListener('click', function () {
      var f = document.createElement('iframe');
      f.src = 'https://www.youtube-nocookie.com/embed/' + vid + '?autoplay=1&rel=0';
      f.title = 'CmunSelections on YouTube';
      f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
      f.allowFullscreen = true;
      box.innerHTML = '';
      box.appendChild(f);
    });
    box.appendChild(btn);
    box.hidden = false;

    var links = document.querySelector('.latest-links');
    var watch = links.querySelector('.latest-fallback');
    watch.href = 'https://youtu.be/' + vid;
    watch.textContent = 'Watch on YouTube';
    newest.querySelectorAll('.selections-links a').forEach(function (a) {
      if (/youtu/.test(a.href)) return;
      links.appendChild(document.importNode(a, true));
    });
  }
})();

// Mixes page
(function () {
  var grid = document.querySelector('.selections-grid');
  if (!grid) return;
  var cards = grid.querySelectorAll('.selections-item');

  // 1. Past Weeks: the newest 8 (4 on a phone), the rest behind "Show all weeks"
  var SHOW = window.matchMedia('(max-width: 640px)').matches ? 4 : 8;
  if (cards.length > SHOW) {
    for (var j = SHOW; j < cards.length; j++) cards[j].classList.add('older');
    grid.classList.add('collapsed');
    var toggle = document.querySelector('.weeks-toggle');
    toggle.textContent = 'Show all ' + cards.length + ' weeks';
    toggle.hidden = false;
    toggle.addEventListener('click', function () {
      var open = grid.classList.toggle('collapsed') === false;
      toggle.textContent = open ? 'Show fewer weeks' : 'Show all ' + cards.length + ' weeks';
    });
  }

  // 2. Mixcloud player: the newest CmunSelections show that has a Mixcloud link
  var mc = grid.querySelector('a[href*="mixcloud.com/CmunSelecta/"]');
  var m = mc && /mixcloud\.com(\/CmunSelecta\/[\w-]+\/)/.exec(mc.href);
  if (m) {
    var frame = document.querySelector('#mixes .sc-embed iframe');
    frame.src = 'https://www.mixcloud.com/widget/iframe/?hide_cover=1&mini=1&feed=' + encodeURIComponent(m[1]);
    var card = mc.closest('.selections-item');
    var wl = card && card.querySelector('.week-label');
    document.querySelector('.mix-player-label').textContent =
      'Latest show on Mixcloud' + (wl ? ': ' + wl.textContent.trim() : '');
  }
})();

// Copy the press bio
(function () {
  var b = document.querySelector('.copy-bio');
  if (!b || !navigator.clipboard) { if (b) b.hidden = true; return; }
  b.addEventListener('click', function () {
    navigator.clipboard.writeText(document.querySelector('.press-bio').textContent.trim()).then(function () {
      b.textContent = 'Copied ✓';
      setTimeout(function () { b.textContent = 'Copy bio'; }, 2000);
    });
  });
})();

// Gallery: render assets/gallery.json, click a photo to open it full-size
(function () {
  function safe(p) { return typeof p === 'string' && /^assets\/[\w\-\/. ]+\.(webp|jpe?g|png|avif|gif)$/i.test(p) && p.indexOf('..') < 0; }
  if (!document.getElementById('gallery')) return;
  fetch('/assets/gallery.json', { cache: 'no-cache' })
    .then(function (r) { return r.ok ? r.json() : { photos: [] }; })
    .then(function (data) {
      // paths in the file start with assets/, the pages live in folders: make them absolute
      var photos = (data.photos || [])
        .filter(function (p) { return p && safe(p.src) && (!p.thumb || safe(p.thumb)); })
        .map(function (p) { return { src: '/' + p.src, thumb: p.thumb && '/' + p.thumb, alt: p.alt, caption: p.caption }; });
      if (!photos.length) return;
      var grid = document.querySelector('#gallery .gallery-grid');
      var box = document.querySelector('#gallery .gallery-lightbox');
      var big = box.querySelector('img');
      var cap = box.querySelector('figcaption');
      var current = 0;

      function show(i) {
        current = (i + photos.length) % photos.length;
        var p = photos[current];
        big.src = p.src;
        big.alt = p.alt || '';
        cap.textContent = p.caption || '';
        cap.hidden = !p.caption;
      }

      photos.forEach(function (p, i) {
        var li = document.createElement('li');
        var b = document.createElement('button');
        b.type = 'button';
        b.setAttribute('aria-label', 'Open photo: ' + (p.alt || 'photo ' + (i + 1)));
        var img = document.createElement('img');
        img.src = p.thumb || p.src;
        img.alt = p.alt || '';
        img.loading = 'lazy';
        img.decoding = 'async';
        b.appendChild(img);
        b.addEventListener('click', function () {
          show(i);
          if (box.showModal) box.showModal(); else window.open(p.src, '_blank', 'noopener');
        });
        li.appendChild(b);
        grid.appendChild(li);
      });

      var many = photos.length > 1;
      box.querySelector('.lb-prev').hidden = !many;
      box.querySelector('.lb-next').hidden = !many;
      box.querySelector('.lb-prev').addEventListener('click', function () { show(current - 1); });
      box.querySelector('.lb-next').addEventListener('click', function () { show(current + 1); });
      box.querySelector('.lb-close').addEventListener('click', function () { box.close(); });
      // click outside the photo closes it; arrow keys step through (Esc closes natively)
      box.addEventListener('click', function (e) { if (e.target === box || e.target.tagName === 'FIGURE') box.close(); });
      box.addEventListener('keydown', function (e) {
        if (!many) return;
        if (e.key === 'ArrowLeft') show(current - 1);
        if (e.key === 'ArrowRight') show(current + 1);
      });

      document.getElementById('gallery').hidden = false;
      keepAnchor();
    })
    .catch(function () { /* no gallery file: section stays hidden */ });
})();

// Upcoming gigs: render assets/gigs.json, drop gigs once their day is over.
// data-gigs on the section says how many to show: a number (homepage) or "all" (booking page).
(function () {
  var section = document.querySelector('[data-gigs]');
  if (!section) return;
  var MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text) e.textContent = text;
    return e;
  }
  function todayISO() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  fetch('/assets/gigs.json', { cache: 'no-cache' })
    .then(function (r) { return r.ok ? r.json() : { gigs: [] }; })
    .then(function (data) {
      var today = todayISO();
      var gigs = (data.gigs || [])
        .filter(function (g) { return /^\d{4}-\d{2}-\d{2}$/.test(g.date) && g.date >= today; })
        .sort(function (a, b) { return a.date < b.date ? -1 : 1; });
      if (section.dataset.gigs !== 'all') gigs = gigs.slice(0, Number(section.dataset.gigs));
      if (!gigs.length) return;
      var list = section.querySelector('.gig-list');
      gigs.forEach(function (g) {
        var p = g.date.split('-');
        var li = el('li', 'gig');
        var date = el('div', 'gig-date');
        date.appendChild(el('span', 'day', String(parseInt(p[2], 10))));
        date.appendChild(el('span', 'month', MONTHS[parseInt(p[1], 10) - 1] + ' ' + p[0]));
        var info = el('div');
        info.appendChild(el('div', 'gig-name', g.name || ''));
        var meta = [g.venue, g.city].filter(Boolean).join(', ');
        if (g.time) meta += (meta ? ' · ' : '') + g.time;
        if (g.with) meta += (meta ? ' · ' : '') + 'with ' + g.with;
        info.appendChild(el('div', 'gig-meta', meta));
        if (g.note) info.appendChild(el('div', 'gig-note', g.note));
        li.appendChild(date);
        li.appendChild(info);
        if (g.url && /^https:\/\//.test(g.url)) {
          var a = el('a', 'btn btn-ghost', 'Event info');
          a.href = g.url; a.target = '_blank'; a.rel = 'noopener';
          li.appendChild(a);
        }
        list.appendChild(li);
      });
      // schema.org events, so Google and AI search can list the gigs
      var ld = document.createElement('script');
      ld.type = 'application/ld+json';
      ld.textContent = JSON.stringify(gigs.map(function (g) {
        var ev = {
          '@context': 'https://schema.org', '@type': 'MusicEvent',
          name: g.name, startDate: g.date + (/^\d\d:\d\d/.test(g.time || '') ? 'T' + g.time.slice(0, 5) : ''),
          location: { '@type': 'Place', name: g.venue || g.city, address: [g.venue, g.city].filter(Boolean).join(', ') },
          performer: { '@type': 'Person', name: 'CmunSelecta', url: 'https://cmunselecta.com/' },
          eventStatus: 'https://schema.org/EventScheduled',
          eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode'
        };
        if (g.with) ev.organizer = { '@type': 'Organization', name: g.with };
        if (g.url) ev.url = g.url;
        if (g.note) ev.description = g.note;
        return ev;
      }));
      document.head.appendChild(ld);
      section.hidden = false;
      document.querySelector('.gigs-divider').hidden = false;
      keepAnchor();
    })
    .catch(function () { /* no gigs file: section stays hidden */ });
})();

// More mixes: genre wraps and monthly best-ofs from assets/mixes.json
(function () {
  var box = document.querySelector('#more-mixes .more-groups');
  if (!box) return;
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text) e.textContent = text;
    return e;
  }
  function ok(url) { return typeof url === 'string' && /^https:\/\//.test(url); }
  function icon(url) {
    if (/youtu/.test(url)) return 'fa-brands fa-youtube';
    if (/mixcloud\.com/.test(url)) return 'fa-brands fa-mixcloud';
    if (/soundcloud\.com/.test(url)) return 'fa-brands fa-soundcloud';
    return 'fa-solid fa-play';
  }
  fetch('/assets/mixes.json', { cache: 'no-cache' })
    .then(function (r) { return r.ok ? r.json() : { groups: [] }; })
    .then(function (data) {
      (data.groups || []).forEach(function (g) {
        var mixes = (g.mixes || []).filter(function (m) { return m.title && ok(m.url); });
        if (!mixes.length && !ok(g.playlist)) return;
        var card = el('div', 'more-group');
        card.appendChild(el('h3', '', g.title || ''));
        if (g.blurb) card.appendChild(el('p', 'more-blurb', g.blurb));
        var ul = el('ul');
        mixes.forEach(function (m) {
          var li = el('li');
          var a = el('a', 'mix-link');
          a.href = m.url; a.target = '_blank'; a.rel = 'noopener';
          var i = el('i', 'mix-icon ' + icon(m.url));
          a.appendChild(i);
          a.appendChild(document.createTextNode(m.title));
          li.appendChild(a);
          ul.appendChild(li);
        });
        card.appendChild(ul);
        if (ok(g.playlist)) {
          var p = el('a', 'btn btn-ghost more-playlist');
          p.href = g.playlist; p.target = '_blank'; p.rel = 'noopener';
          p.appendChild(el('i', 'fa-brands fa-youtube'));
          p.lastChild.style.marginRight = '0.5rem';
          p.appendChild(document.createTextNode('YouTube playlist'));
          card.appendChild(p);
        }
        box.appendChild(card);
      });
      keepAnchor();
    })
    .catch(function () { /* no mixes file: only the playlists link shows */ });
})();

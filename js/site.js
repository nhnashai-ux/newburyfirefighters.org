/* NFA site: the Still view toggle, the live card and past-event hiding. No dependencies.
   Everything works without this file: links are plain links, and the still edition is the base style. */
(function () {
  'use strict';
  var root = document.documentElement;

  // Still view: a real toggle button, remembered between visits.
  var toggle = document.querySelector('.still-toggle');
  if (toggle) {
    var sync = function () { toggle.setAttribute('aria-pressed', root.hasAttribute('data-still') ? 'true' : 'false'); };
    toggle.hidden = false;
    sync();
    toggle.addEventListener('click', function () {
      var on = !root.hasAttribute('data-still');
      if (on) root.setAttribute('data-still', ''); else root.removeAttribute('data-still');
      try { localStorage.setItem('nfa-still', on ? '1' : '0'); } catch (e) {}
      sync();
    });
  }

  // Cards sit in the sky: tell the CSS how far down the stage the cards reach (layout boxes, not the
  // animated ones), so the sun sinks just enough that its disc and rays stay below every card (plates.css).
  var plate = document.querySelector('.plate-p1'), stage = plate && plate.querySelector('.stage:not([class*="pose-"])');
  var sky = function () {
    if (!stage || root.hasAttribute('data-still')) return;
    var pad = parseFloat(getComputedStyle(stage).paddingTop) || 0, low = 0, hero = 0;
    plate.querySelectorAll('.stop-card').forEach(function (c) { low = Math.max(low, c.offsetTop + c.offsetHeight); });
    var h = plate.querySelector('.hero-card');
    if (h) hero = h.offsetTop + h.offsetHeight;
    if (!low) return;
    plate.style.setProperty('--sky', Math.ceil(low - pad + 10) + 'px');
    plate.style.setProperty('--sky-hero', Math.ceil(hero - pad + 10) + 'px');
  };
  sky();
  addEventListener('resize', sky);
  if (document.fonts) document.fonts.ready.then(sky);
  if (toggle) toggle.addEventListener('click', sky);

  // Coming up: hide events whose last day has passed since the build (build.py drops older ones).
  var today = new Date(), iso = today.getFullYear() + '-' + ('0' + (today.getMonth() + 1)).slice(-2) + '-' + ('0' + today.getDate()).slice(-2);
  document.querySelectorAll('[data-end]').forEach(function (li) { if (li.getAttribute('data-end') < iso) li.remove(); });
  var list = document.querySelector('.events');
  if (list && !list.children.length) list.outerHTML = '<p>New events are posted on Facebook.</p>';

  // Today in Newbury: sunset computed here (no network), weather from the National Weather Service.
  var card = document.querySelector('.live-card');
  if (!card) return;
  var LAT = 43.3215, LNG = -72.0359, R = Math.PI / 180, TZ = 'America/New_York';
  var clock = function (d) { return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: TZ }).replace('AM', 'am').replace('PM', 'pm'); };
  var sunset = function (d) {   // the sunrise equation (NOAA-style approximation, within a minute or so)
    var n = Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), 12) / 864e5 + 2440587.5 - 2451545);
    var j = n - LNG / 360, m = (357.5291 + 0.98560028 * j) % 360;
    var c = 1.9148 * Math.sin(m * R) + 0.02 * Math.sin(2 * m * R) + 0.0003 * Math.sin(3 * m * R);
    var l = (m + c + 282.9372) % 360;
    var transit = 2451545 + j + 0.0053 * Math.sin(m * R) - 0.0069 * Math.sin(2 * l * R);
    var dec = Math.asin(Math.sin(l * R) * Math.sin(23.4397 * R));
    var w = Math.acos((Math.sin(-0.833 * R) - Math.sin(LAT * R) * Math.sin(dec)) / (Math.cos(LAT * R) * Math.cos(dec)));
    return new Date((transit + w / R / 360 - 2440587.5) * 864e5);
  };
  var sun = card.querySelector('.sun');
  sun.querySelector('.sunset').textContent = clock(sunset(today));
  sun.hidden = false;

  var GRID = 'https://api.weather.gov/gridpoints/GYX/16,32/forecast';   // from /points/43.3215,-72.0359
  var get = function (url) {
    var ctl = 'AbortController' in window ? new AbortController() : null;
    if (ctl) setTimeout(function () { ctl.abort(); }, 8000);
    return fetch(url, { headers: { Accept: 'application/geo+json' }, signal: ctl && ctl.signal })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (j) { return j.properties.periods[0]; });
  };
  Promise.all([get(GRID + '/hourly'), get(GRID)]).then(function (p) {
    var now = p[0], next = p[1];
    card.querySelector('.wx-now').textContent = 'Now ' + now.temperature + '°' + now.temperatureUnit + ', ' + now.shortForecast.toLowerCase() +
      (now.windSpeed ? ', wind ' + (now.windDirection ? now.windDirection + ' ' : '') + now.windSpeed : '');
    card.querySelector('.wx-next').textContent = next.name + ': ' + (next.isDaytime ? 'high ' : 'low ') + next.temperature + '°' + next.temperatureUnit + ', ' + next.shortForecast.toLowerCase();
    card.querySelector('.wx').hidden = false;
    card.querySelector('.live-tag').hidden = false;
  }).catch(function () { /* offline or blocked: the sunset line and links stand on their own */ });
})();

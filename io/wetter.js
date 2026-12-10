/* Wetter und Standort (optional, Menü „Wetter und Standort“): Position messen, Wetter aus mehreren freien Quellen holen,
   Stationsdruck, Luftdichte und Dichtehöhe berechnen. Es gibt keinen Schlüssel und keinen eigenen Server.
   Die Quellen werden tolerant gelesen: fehlt ein Feld oder fällt eine Quelle aus, zählt der Rest. */
(function () {
  'use strict';
  const SB = window.SB, t = SB.t;

  const cfg = () => {
    const S = SB.state.settings;
    if (!S.wetter || typeof S.wetter !== 'object') S.wetter = {};
    const w = S.wetter;
    if (typeof w.an !== 'boolean') w.an = false;
    if (![5, 4, 3, 2].includes(w.stellen)) w.stellen = 5;
    if (typeof w.inBackup !== 'boolean') w.inBackup = true;
    if (typeof w.inSync !== 'boolean') w.inSync = false;
    return w;
  };
  const num = (v) => (typeof v === 'number' && isFinite(v) ? v : (typeof v === 'string' && v.trim() !== '' && isFinite(+v) ? +v : null));
  const runde = (v, n) => (v == null ? null : Math.round(v * Math.pow(10, n)) / Math.pow(10, n));
  const median = (a) => {
    const s = a.filter((x) => x != null).sort((x, y) => x - y);
    if (!s.length) return null;
    const m = s.length >> 1;
    return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
  };
  const spanne = (a) => { const s = a.filter((x) => x != null); return s.length > 1 ? Math.max.apply(null, s) - Math.min.apply(null, s) : null; };
  // Windrichtung: Mittel über Einheitsvektoren (350° und 10° ergeben 0°)
  const richtungMittel = (a) => {
    const s = a.filter((x) => x != null);
    if (!s.length) return null;
    let x = 0, y = 0;
    s.forEach((d) => { x += Math.cos(d * Math.PI / 180); y += Math.sin(d * Math.PI / 180); });
    if (Math.abs(x) < 1e-9 && Math.abs(y) < 1e-9) return s[0];
    return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
  };
  const richtungSpanne = (a) => {
    const s = a.filter((x) => x != null);
    if (s.length < 2) return null;
    let m = 0;
    for (let i = 0; i < s.length; i++) for (let j = i + 1; j < s.length; j++) { const d = Math.abs(s[i] - s[j]) % 360; m = Math.max(m, d > 180 ? 360 - d : d); }
    return m;
  };

  // ---------- Physik ----------
  const P = {
    // Druck auf Meereshöhe → Druck in der Höhe h (m), Temperatur T (°C) vor Ort
    stationsdruck(pMsl, T, h) { return pMsl * Math.pow(1 - 0.0065 * h / (T + 0.0065 * h + 273.15), 5.257); },
    msl(pSt, T, h) { return pSt / Math.pow(1 - 0.0065 * h / (T + 0.0065 * h + 273.15), 5.257); },
    saettigung(T) { return 6.1078 * Math.pow(10, 7.5 * T / (T + 237.3)); }, // hPa
    // Luftdichte in kg/m³ aus Stationsdruck (hPa), Temperatur (°C) und relativer Feuchte (%)
    dichte(pSt, T, rh) {
      const Tk = T + 273.15, e = Math.max(0, Math.min(100, rh == null ? 0 : rh)) / 100 * P.saettigung(T);
      return ((pSt - e) * 100) / (287.05 * Tk) + (e * 100) / (461.5 * Tk);
    },
    dichteHoehe(rho) { return 44330.8 * (1 - Math.pow(rho / 1.225, 0.234969)); }, // m (Standardatmosphäre)
  };

  // Berechnet aus den Rohwerten Stationsdruck, Dichte und Dichtehöhe; fehlt etwas, bleibt das Ergebnis leer
  function rechne(w) {
    const o = { druck: null, dichte: null, dichtehoehe: null };
    const T = num(w.temp), rh = num(w.feuchte), h = num(w.hoehe);
    let p = num(w.druck);
    if (p == null && num(w.druckMsl) != null && T != null && h != null) p = P.stationsdruck(w.druckMsl, T, h);
    if (p != null) o.druck = p;
    if (p != null && T != null) {
      o.dichte = P.dichte(p, T, rh == null ? 50 : rh);
      o.dichtehoehe = P.dichteHoehe(o.dichte);
    }
    return o;
  }

  // ---------- Quellen ----------
  const ms = (kmh) => (kmh == null ? null : kmh / 3.6);
  const QUELLEN = [
    {
      id: 'open-meteo', name: 'Open-Meteo',
      url: (la, lo) => 'https://api.open-meteo.com/v1/forecast?latitude=' + la + '&longitude=' + lo + '&current=temperature_2m,relative_humidity_2m,pressure_msl,surface_pressure,wind_speed_10m,wind_direction_10m,wind_gusts_10m&wind_speed_unit=ms&timezone=UTC',
      lies(j) {
        const c = j && j.current;
        if (!c) return null;
        let msl = num(c.pressure_msl);
        const hoehe = num(j.elevation);
        // fehlt der Meeresdruck, aus dem Oberflächendruck des Modells zurückrechnen
        if (msl == null && num(c.surface_pressure) != null && hoehe != null && num(c.temperature_2m) != null) msl = P.msl(num(c.surface_pressure), num(c.temperature_2m), hoehe);
        return { temp: num(c.temperature_2m), feuchte: num(c.relative_humidity_2m), druckMsl: msl, wind: num(c.wind_speed_10m), richtung: num(c.wind_direction_10m), boe: num(c.wind_gusts_10m), hoehe, zeit: c.time || null };
      },
    },
    {
      id: 'bright-sky', name: 'Bright Sky (DWD)',
      url: (la, lo) => 'https://api.brightsky.dev/current_weather?lat=' + la + '&lon=' + lo,
      lies(j) {
        const c = j && j.weather;
        if (!c) return null;
        const pick = (...ks) => { for (const k of ks) { const v = num(c[k]); if (v != null) return v; } return null; };
        // Windwerte des DWD kommen in km/h
        return { temp: pick('temperature'), feuchte: pick('relative_humidity'), druckMsl: pick('pressure_msl'), wind: ms(pick('wind_speed_10', 'wind_speed_30', 'wind_speed')), richtung: pick('wind_direction_10', 'wind_direction_30', 'wind_direction'), boe: ms(pick('wind_gust_speed_10', 'wind_gust_speed_30', 'wind_gust_speed')), hoehe: null, zeit: c.timestamp || null };
      },
    },
    {
      id: 'met-no', name: 'MET Norway',
      // MET verlangt höchstens vier Nachkommastellen
      url: (la, lo) => 'https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=' + runde(la, 4) + '&lon=' + runde(lo, 4),
      lies(j) {
        const ts = j && j.properties && j.properties.timeseries;
        const d = ts && ts[0] && ts[0].data && ts[0].data.instant && ts[0].data.instant.details;
        if (!d) return null;
        const hoehe = j.geometry && Array.isArray(j.geometry.coordinates) ? num(j.geometry.coordinates[2]) : null;
        return { temp: num(d.air_temperature), feuchte: num(d.relative_humidity), druckMsl: num(d.air_pressure_at_sea_level), wind: num(d.wind_speed), richtung: num(d.wind_from_direction), boe: num(d.wind_speed_of_gust), hoehe, zeit: ts[0].time || null };
      },
    },
  ];

  async function holeQuelle(q, la, lo) {
    const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const to = ctl ? setTimeout(() => ctl.abort(), 10000) : null;
    try {
      // bewusst ohne eigene Kopfzeilen und Optionen: so bleibt es eine einfache Anfrage ohne Vorabprüfung
      const r = await fetch(q.url(la, lo), { signal: ctl ? ctl.signal : undefined });
      if (!r.ok) return { id: q.id, name: q.name, ok: false, fehler: 'HTTP ' + r.status };
      const d = q.lies(await r.json());
      if (!d || (d.temp == null && d.druckMsl == null && d.wind == null)) return { id: q.id, name: q.name, ok: false, fehler: t('keine Werte') };
      return Object.assign({ id: q.id, name: q.name, ok: true }, d);
    } catch (e) {
      return { id: q.id, name: q.name, ok: false, fehler: e && e.name === 'AbortError' ? t('Zeitüberschreitung') : t('nicht erreichbar') };
    } finally { if (to) clearTimeout(to); }
  }

  // ---------- Standort ----------
  function position() {
    return new Promise((res, rej) => {
      if (!navigator.geolocation) return rej(new Error(t('Dieses Gerät bietet keine Standortbestimmung.')));
      if (window.isSecureContext === false) return rej(new Error(t('Der Standort funktioniert nur über eine sichere Verbindung (HTTPS).')));
      navigator.geolocation.getCurrentPosition(
        (p) => res({ lat: p.coords.latitude, lon: p.coords.longitude, genau: num(p.coords.accuracy), alt: num(p.coords.altitude), altGenau: num(p.coords.altitudeAccuracy) }),
        (e) => rej(new Error(e && e.code === 1 ? t('Der Standortzugriff wurde nicht erlaubt.') : e && e.code === 3 ? t('Die Standortbestimmung hat zu lange gedauert.') : t('Der Standort ist nicht verfügbar.'))),
        { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 });
    });
  }

  // Fasst die Quellen zusammen: Mittelwert (Median) und Abweichung
  function fasse(erg) {
    const ok = erg.filter((x) => x.ok);
    const f = (k) => ok.map((x) => x[k]);
    return {
      temp: median(f('temp')), feuchte: median(f('feuchte')), druckMsl: median(f('druckMsl')), wind: median(f('wind')), boe: median(f('boe')),
      richtung: richtungMittel(f('richtung')),
      abw: { temp: spanne(f('temp')), druckMsl: spanne(f('druckMsl')), wind: spanne(f('wind')), richtung: richtungSpanne(f('richtung')) },
      hoehe: median(f('hoehe')), n: ok.length,
    };
  }

  const W = (SB.wetter = {
    cfg, P, rechne, QUELLEN, fasse, median, richtungMittel,
    an: () => cfg().an === true,
    stellen: () => cfg().stellen,
    // Anzeige: ungefähre Genauigkeit der gespeicherten Koordinaten
    genauText(n) { return { 5: '≈ 1 m', 4: '≈ 10 m', 3: '≈ 100 m', 2: '≈ 1 km' }[n] || ''; },
    // Wetter für einen Ort holen und einen Wetterblock bauen. pos: { lat, lon, genau?, alt? }
    async hole(pos, opt) {
      opt = opt || {};
      const n = cfg().stellen;
      const la = runde(pos.lat, n), lo = runde(pos.lon, n);
      const erg = await Promise.all(QUELLEN.map((q) => holeQuelle(q, la, lo)));
      const z = fasse(erg);
      const o = {
        zeit: SB.nowIso(), lat: la, lon: lo, stellen: n,
        genau: pos.genau != null ? Math.round(pos.genau) : null,
        hoehe: null, hoeheQuelle: '', gpsHoehe: pos.alt != null ? Math.round(pos.alt) : null,
        temp: runde(z.temp, 1), feuchte: z.feuchte != null ? Math.round(z.feuchte) : null,
        druckMsl: runde(z.druckMsl, 1), druck: null,
        wind: runde(z.wind, 1), richtung: z.richtung != null ? Math.round(z.richtung) : null, boe: runde(z.boe, 1),
        quellen: erg.map((x) => ({ id: x.id, name: x.name, ok: x.ok, fehler: x.ok ? '' : x.fehler, zeit: x.zeit || '' })),
        abw: { temp: runde(z.abw.temp, 1), druckMsl: runde(z.abw.druckMsl, 1), wind: runde(z.abw.wind, 1), richtung: z.abw.richtung != null ? Math.round(z.abw.richtung) : null },
        man: {},
      };
      // Höhe: Geländemodell der Wetterquelle (stabil, über NN); das GPS meldet oft die Höhe über dem Ellipsoid und liegt dann gut 40 m daneben
      if (opt.hoehe != null) { o.hoehe = opt.hoehe; o.hoeheQuelle = 'manuell'; o.man.hoehe = true; }
      else if (z.hoehe != null) { o.hoehe = Math.round(z.hoehe); o.hoeheQuelle = 'gelaende'; }
      else if (pos.alt != null) { o.hoehe = Math.round(pos.alt); o.hoeheQuelle = 'gps'; }
      W.neuRechnen(o);
      return o;
    },
    // Abgeleitete Werte nach jeder Änderung neu berechnen; von Hand eingetragene Werte bleiben stehen
    neuRechnen(o) {
      o.man = o.man || {};
      const c = rechne(Object.assign({}, o, { druck: o.man.druck ? o.druck : null }));
      if (!o.man.druck) o.druck = c.druck != null ? runde(c.druck, 1) : null;
      o.dichte = c.dichte != null ? runde(c.dichte, 3) : null;
      o.dichtehoehe = c.dichtehoehe != null ? Math.round(c.dichtehoehe) : null;
      return o;
    },
    // Standort messen und Wetter holen (ein Tipp). Wirft bei Standortfehlern; Wetterfehler stehen in o.quellen
    async holeMitStandort() {
      const pos = await position();
      return W.hole(pos);
    },
    // Wetter zu eingetippten Koordinaten
    async holeFuerOrt(lat, lon) {
      lat = num(String(lat).replace(',', '.')); lon = num(String(lon).replace(',', '.'));
      if (lat == null || lon == null || Math.abs(lat) > 90 || Math.abs(lon) > 180) throw new Error(t('Bitte gültige Koordinaten in Grad eintragen.'));
      return W.hole({ lat, lon });
    },
    // Wetterblock für Export/Sicherung
    fuerBackup: () => cfg().inBackup !== false,
    fuerSync: () => cfg().inSync === true,
    // Kurztext für Listen
    kurz(o) {
      if (!o) return '';
      const s = [];
      if (o.temp != null) s.push(o.temp.toLocaleString(SB.lang === 'en' ? 'en' : 'de') + ' °C');
      if (o.druck != null) s.push(Math.round(o.druck) + ' hPa');
      if (o.dichtehoehe != null) s.push('DA ' + o.dichtehoehe + ' m');
      return s.join(' · ');
    },
  });
})();

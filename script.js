(function () {
  "use strict";

  var LOOSE = 0.4;
  var BAG_FILL = 0.5;
  var BAG40 = 0.04 * BAG_FILL;
  var BAG60 = 0.06 * BAG_FILL;
  var STORAGE_KEY = "opal-v1";

  var SPECIES = [
    { id: "grab", name: "Grab", group: "Liściaste", rho15: 830, soft: false },
    { id: "robinia", name: "Robinia (akacja)", group: "Liściaste", rho15: 770, soft: false },
    { id: "jesion", name: "Jesion", group: "Liściaste", rho15: 750, soft: false },
    { id: "buk", name: "Buk", group: "Liściaste", rho15: 720, soft: false },
    { id: "dab", name: "Dąb", group: "Liściaste", rho15: 710, soft: false },
    { id: "wiaz", name: "Wiąz", group: "Liściaste", rho15: 680, soft: false },
    { id: "klon", name: "Klon", group: "Liściaste", rho15: 660, soft: false },
    { id: "brzoza", name: "Brzoza", group: "Liściaste", rho15: 650, soft: false },
    { id: "olcha", name: "Olcha", group: "Liściaste", rho15: 530, soft: false },
    { id: "topola", name: "Topola", group: "Liściaste", rho15: 450, soft: false },
    { id: "modrzew", name: "Modrzew", group: "Iglaste", rho15: 600, soft: true },
    { id: "sosna", name: "Sosna", group: "Iglaste", rho15: 550, soft: true },
    { id: "swierk", name: "Świerk", group: "Iglaste", rho15: 470, soft: true },
    { id: "jodla", name: "Jodła", group: "Iglaste", rho15: 450, soft: true }
  ];

  var UNIT_LABEL = {
    mp: "mp ułożony",
    luzem: "mp luzem",
    m3: "m³ lity",
    kg: "kg",
    w40: "worek 40 l",
    w60: "worek 60 l"
  };

  function findSpecies(id) {
    for (var i = 0; i < SPECIES.length; i++) {
      if (SPECIES[i].id === id) return SPECIES[i];
    }
    return null;
  }

  function parseNumber(raw) {
    if (raw == null) return null;
    var t = String(raw).trim().replace(/\s+/g, "").replace(",", ".");
    if (t === "") return null;
    if (!/^[+-]?(\d+(\.\d+)?|\.\d+)$/.test(t)) return NaN;
    var n = Number(t);
    return Number.isFinite(n) ? n : NaN;
  }

  function density(species, moisture) {
    return species.rho15 * 0.85 / (1 - moisture / 100);
  }

  function calorific(species, moisture) {
    var qDry = species.soft ? 19.2 : 18.5;
    var qMj = qDry * (1 - moisture / 100) - 2.443 * (moisture / 100);
    if (qMj < 0) qMj = 0;
    return { qMj: qMj, qKwh: qMj / 3.6, qDry: qDry };
  }

  function readSeason(input) {
    var power = parseNumber(input.power);
    var hours = parseNumber(input.hours);
    var days = parseNumber(input.days);
    var eff = parseNumber(input.eff);
    var values = [power, hours, days, eff];
    if (values.some(function (n) { return n == null; })) return { ok: false, reason: "empty" };
    if (values.some(function (n) { return Number.isNaN(n); })) return { ok: false, reason: "bad" };
    if (power < 0 || power > 200 || hours < 0 || hours > 24 || days < 0 || days > 366 || eff < 0 || eff > 100) {
      return { ok: false, reason: "range" };
    }
    if (power === 0 || hours === 0 || days === 0 || eff === 0) return { ok: false, reason: "zero" };
    return { ok: true, power: power, hours: hours, days: days, eff: eff };
  }

  function compute(input) {
    var errors = [];
    var species = findSpecies(input.species);
    var moisture = parseNumber(input.moisture);
    var qty = parseNumber(input.qty);
    var stack = parseNumber(input.stackFill);
    var price = parseNumber(input.price);

    if (!species) errors.push("Wybierz gatunek.");
    if (moisture == null || Number.isNaN(moisture) || moisture < 0 || moisture >= 80) {
      errors.push("Wilgotność podaj od 0 do 79%.");
    }
    if (stack == null || Number.isNaN(stack) || stack < 0.21 || stack > 0.98) {
      errors.push("Współczynnik ułożenia: od 0,21 do 0,98.");
    }
    if (qty == null || Number.isNaN(qty) || qty <= 0) {
      errors.push("Ilość musi być większa od zera.");
    } else if (qty > 100000) {
      errors.push("Za duża ilość.");
    }
    if (Number.isNaN(price) || (price != null && price < 0)) errors.push("Cena nie może być ujemna.");
    if (price != null && price > 100000000) errors.push("Za duża cena.");
    var known = { mp: 1, luzem: 1, m3: 1, kg: 1, w40: 1, w60: 1 };
    if (!known[input.unit]) errors.push("Nieznana jednostka.");
    if (errors.length) return { ok: false, errors: errors };

    var rho = density(species, moisture);
    var heat = calorific(species, moisture);
    var solid;
    var mass;
    if (input.unit === "kg") {
      mass = qty;
      solid = mass / rho;
    } else if (input.unit === "m3") {
      solid = qty;
      mass = solid * rho;
    } else if (input.unit === "mp") {
      solid = qty * stack;
      mass = solid * rho;
    } else if (input.unit === "luzem") {
      solid = qty * LOOSE;
      mass = solid * rho;
    } else if (input.unit === "w40") {
      solid = qty * BAG40;
      mass = solid * rho;
    } else {
      solid = qty * BAG60;
      mass = solid * rho;
    }

    var kwh = mass * heat.qKwh;
    var mp = solid / stack;
    var loose = solid / LOOSE;
    var result = {
      ok: true,
      species: species,
      moisture: moisture,
      unit: input.unit,
      qty: qty,
      stack: stack,
      rho: rho,
      qMj: heat.qMj,
      qKwh: heat.qKwh,
      solid: solid,
      mass: mass,
      kwh: kwh,
      mp: mp,
      loose: loose,
      bags40: solid / BAG40,
      kwhPerMp: (stack * rho * heat.qKwh),
      money: null,
      season: null,
      seasonNote: ""
    };

    if (price != null && kwh > 0 && solid > 0) {
      result.money = {
        total: price,
        perSolid: price / solid,
        perMp: price / mp,
        perKwh: price / kwh,
        perKwhRoom: null
      };
    }

    var season = readSeason(input);
    if (!season.ok) {
      result.seasonNote = season.reason === "range"
        ? "Sprawdź sezon: moc do 200 kW, godziny do 24, dni do 366, sprawność do 100%."
        : "Uzupełnij moc, godziny, dni i sprawność, żeby policzyć sezon.";
      return result;
    }

    var kwhRoom = kwh * (season.eff / 100);
    result.kwhRoom = kwhRoom;
    result.eff = season.eff;
    if (result.money) result.money.perKwhRoom = price / kwhRoom;
    var need = season.power * season.hours * season.days;
    var perMpRoom = kwhRoom / mp;
    result.season = {
      need: need,
      mpNeed: need / perMpRoom,
      solidNeed: need / (kwhRoom / solid),
      massNeed: need / (kwhRoom / mass),
      cover: kwhRoom / need,
      daysCovered: kwhRoom / (season.power * season.hours),
      cost: result.money ? (need / kwhRoom) * price : null,
      power: season.power,
      hours: season.hours,
      days: season.days
    };
    return result;
  }

  if (typeof document === "undefined") {
    globalThis.OPAL = {
      compute: compute,
      parseNumber: parseNumber,
      SPECIES: SPECIES,
      LOOSE: LOOSE,
      BAG40: BAG40
    };
    return;
  }

  var nf1 = new Intl.NumberFormat("pl-PL", { maximumFractionDigits: 1 });
  var nf2 = new Intl.NumberFormat("pl-PL", { maximumFractionDigits: 2 });
  var nf0 = new Intl.NumberFormat("pl-PL", { maximumFractionDigits: 0 });
  var pln = new Intl.NumberFormat("pl-PL", { style: "currency", currency: "PLN" });
  var plnKwh = new Intl.NumberFormat("pl-PL", { style: "currency", currency: "PLN", minimumFractionDigits: 3, maximumFractionDigits: 3 });

  function fmt(n, digits) {
    if (!Number.isFinite(n)) return "—";
    if (digits === 0) return nf0.format(n);
    if (digits === 2) return nf2.format(n);
    return nf1.format(n);
  }

  function money(n) {
    if (!Number.isFinite(n)) return "—";
    return pln.format(n);
  }

  function moneyKwh(n) {
    if (!Number.isFinite(n)) return "—";
    return plnKwh.format(n);
  }

  var els = {
    species: document.getElementById("species"),
    moist: document.getElementById("moist"),
    moistNum: document.getElementById("moist-num"),
    moistLabel: document.getElementById("moist-label"),
    moistNote: document.getElementById("moist-note"),
    qty: document.getElementById("qty"),
    unit: document.getElementById("unit"),
    stack: document.getElementById("stack"),
    stackHint: document.getElementById("stack-hint"),
    price: document.getElementById("price"),
    power: document.getElementById("power"),
    hours: document.getElementById("hours"),
    days: document.getElementById("days"),
    eff: document.getElementById("eff"),
    error: document.getElementById("error"),
    ok: document.getElementById("ok"),
    hero: document.getElementById("hero"),
    heroUnit: document.getElementById("hero-unit"),
    sub: document.getElementById("sub"),
    stats: document.getElementById("stats"),
    verdict: document.getElementById("verdict"),
    meterWrap: document.getElementById("meter-wrap"),
    meter: document.getElementById("meter"),
    meterLabel: document.getElementById("meter-label"),
    status: document.getElementById("status"),
    copy: document.getElementById("copy"),
    copyNote: document.getElementById("copy-note"),
    offerName: document.getElementById("offer-name"),
    offers: document.getElementById("offers"),
    offerMsg: document.getElementById("offer-msg"),
    clearOffers: document.getElementById("clear-offers"),
    addOffer: document.getElementById("add-offer"),
    dock: document.getElementById("dock"),
    presets: document.querySelectorAll(".presets button")
  };

  var offers = [];
  var saveTimer = 0;
  var statusTimer = 0;
  var lastResult = null;

  function fillSpecies() {
    var groups = {};
    SPECIES.forEach(function (s) {
      if (!groups[s.group]) groups[s.group] = [];
      groups[s.group].push(s);
    });
    Object.keys(groups).forEach(function (name) {
      var og = document.createElement("optgroup");
      og.label = name;
      groups[name].forEach(function (s) {
        var opt = document.createElement("option");
        opt.value = s.id;
        opt.textContent = s.name;
        og.appendChild(opt);
      });
      els.species.appendChild(og);
    });
    els.species.value = "buk";
  }

  function currentInput() {
    return {
      species: els.species.value,
      moisture: els.moistNum.value,
      qty: els.qty.value,
      unit: els.unit.value,
      stackFill: els.stack.value,
      price: els.price.value,
      power: els.power.value,
      hours: els.hours.value,
      days: els.days.value,
      eff: els.eff.value
    };
  }

  function moistureTone(m) {
    if (m <= 20) return { tone: "good", title: "Suche.", text: "Dobre do palenia. Zostaje większość energii." };
    if (m <= 25) return { tone: "warn", title: "Prawie sezonowane.", text: "Da się palić, ale część ciepła pójdzie w parę." };
    if (m <= 35) return { tone: "bad", title: "Wilgotne.", text: "Dużo dymu i sadzy. Lepiej dosuszyć przed sezonem." };
    return { tone: "bad", title: "Mokre.", text: "Świeże albo leżało na deszczu. Słaby zakup do natychmiastowego palenia." };
  }

  function stat(label, value) {
    return "<div><dt>" + label + "</dt><dd>" + value + "</dd></div>";
  }

  function seasonSentence(r) {
    if (!r.season) return r.seasonNote || "";
    var s = r.season;
    var pct = Math.round(s.cover * 100);
    var base = "Sezon " + fmt(s.power, 1) + " kW przez " + fmt(s.hours, 1) + " h i " + fmt(s.days, 0) + " dni to " + fmt(s.need, 0) + " kWh w pokoju. ";
    if (s.cover >= 1) {
      var extra = Math.round((s.cover - 1) * 100);
      return base + "Ten zakup pokrywa sezon" + (extra > 0 ? " i zostaje około " + extra + "% zapasu." : ".");
    }
    return base + "Pokrywa " + pct + "% sezonu, brakuje około " + fmt(s.mpNeed - r.mp, 1) + " mp ułożonego.";
  }

  function render() {
    syncPresets();
    var stack = parseNumber(els.stack.value);
    if (stack != null && !Number.isNaN(stack)) {
      els.stackHint.textContent = "Przy " + fmt(stack, 2) + " jeden metr przestrzenny ułożonych polan to " + fmt(stack, 2) + " m³ litego drewna. Krótsze i równe szczapy wchodzą ciaśniej.";
    } else {
      els.stackHint.textContent = "Wpisz liczbę od 0,21 do 0,98.";
    }
    var moist = parseNumber(els.moistNum.value);
    if (moist != null && !Number.isNaN(moist)) {
      els.moistLabel.textContent = fmt(moist, 0) + "%";
      var tone = moistureTone(moist);
      els.moistNote.textContent = tone.title + " " + tone.text;
    }

    var result = compute(currentInput());
    lastResult = result;
    if (!result.ok) {
      els.ok.hidden = true;
      els.error.hidden = false;
      els.error.textContent = result.errors.join(" ");
      els.dock.textContent = "Sprawdź dane";
      scheduleStatus(result.errors.join(" "));
      return;
    }

    els.error.hidden = true;
    els.ok.hidden = false;
    els.hero.textContent = fmt(result.kwh, result.kwh >= 100 ? 0 : 1);
    els.heroUnit.textContent = "kWh energii w drewnie";
    els.sub.textContent = result.species.name + " · " + fmt(result.moisture, 0) + "% · " + fmt(result.qty, 2) + " " + UNIT_LABEL[result.unit];

    var rows = [
      stat("Lite drewno", fmt(result.solid, 2) + " m³"),
      stat("Mp ułożone", fmt(result.mp, 2) + " mp"),
      stat("Luzem", fmt(result.loose, 2) + " mp"),
      stat("Masa", fmt(result.mass, 0) + " kg"),
      stat("Energia na 1 mp", fmt(result.kwhPerMp, 0) + " kWh"),
      stat("Wartość opałowa", fmt(result.qMj, 1) + " MJ/kg")
    ];
    if (result.kwhRoom != null) {
      rows.push(stat("Do pokoju", fmt(result.kwhRoom, 0) + " kWh"));
      rows.push(stat("Starczy na", fmt(result.season.daysCovered, 1) + " dób"));
    }
    if (result.money) {
      rows.push(stat("Za 1 mp ułożony", money(result.money.perMp)));
      rows.push(stat(result.money.perKwhRoom != null ? "Za kWh w pokoju" : "Za kWh w drewnie", moneyKwh(result.money.perKwhRoom != null ? result.money.perKwhRoom : result.money.perKwh)));
    }
    els.stats.innerHTML = rows.join("");

    var wet = moistureTone(result.moisture);
    var sentence = wet.title + " " + seasonSentence(result);
    if (result.money && result.season && result.season.cost != null) {
      sentence += " Cały sezon w tej cenie: " + money(result.season.cost) + ".";
    }
    els.verdict.textContent = sentence;
    els.verdict.dataset.tone = wet.tone;

    if (result.season) {
      var width = Math.max(0, Math.min(100, result.season.cover * 100));
      els.meterWrap.hidden = false;
      els.meter.style.width = width + "%";
      els.meterWrap.querySelector(".meter-bar").setAttribute("aria-label", "Pokrycie sezonu: " + Math.round(width) + " procent");
      els.meterLabel.textContent = result.season.cover >= 1
        ? "Sezon pokryty."
        : "Potrzeba około " + fmt(result.season.mpNeed, 1) + " mp, czyli " + fmt(result.season.massNeed, 0) + " kg.";
    } else {
      els.meterWrap.hidden = true;
    }

    var dock = fmt(result.kwh, 0) + " kWh";
    if (result.money && result.money.perKwhRoom != null) dock += " · " + moneyKwh(result.money.perKwhRoom) + "/kWh";
    else if (result.money) dock += " · " + money(result.money.total);
    els.dock.textContent = dock;
    scheduleStatus(els.sub.textContent + ". " + fmt(result.kwh, 0) + " kilowatogodzin. " + sentence);
    scheduleSave();
  }

  function scheduleStatus(text) {
    clearTimeout(statusTimer);
    statusTimer = setTimeout(function () { els.status.textContent = text; }, 350);
  }

  function syncPresets() {
    var stack = parseNumber(els.stack.value);
    els.presets.forEach(function (btn) {
      var fill = Number(btn.getAttribute("data-fill"));
      var on = stack != null && Math.abs(stack - fill) < 0.001;
      btn.setAttribute("aria-pressed", on ? "true" : "false");
    });
  }

  function draft() {
    return {
      species: els.species.value,
      moist: els.moistNum.value,
      qty: els.qty.value,
      unit: els.unit.value,
      stack: els.stack.value,
      price: els.price.value,
      power: els.power.value,
      hours: els.hours.value,
      days: els.days.value,
      eff: els.eff.value,
      offerName: els.offerName.value,
      offers: offers
    };
  }

  function scheduleSave() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(draft()));
      } catch (err) {
        els.offerMsg.textContent = "Nie udało się zapisać w tej przeglądarce. Wynik i tak jest policzony.";
      }
    }, 200);
  }

  function loadStore() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      var data = JSON.parse(raw);
      if (!data || typeof data !== "object") return;
      if (findSpecies(data.species)) els.species.value = data.species;
      ["qty", "unit", "stack", "price", "power", "hours", "days", "eff"].forEach(function (key) {
        if (typeof data[key] === "string" && els[key]) els[key].value = data[key];
      });
      if (typeof data.moist === "string") {
        els.moistNum.value = data.moist;
        var m = parseNumber(data.moist);
        if (m != null && !Number.isNaN(m)) els.moist.value = String(Math.min(55, Math.max(8, Math.round(m))));
      }
      if (typeof data.offerName === "string") els.offerName.value = data.offerName.slice(0, 60);
      if (Array.isArray(data.offers)) offers = data.offers.filter(validOffer).slice(0, 20);
    } catch (err) {
      offers = [];
    }
  }

  function validOffer(o) {
    return o && typeof o === "object" && typeof o.id === "string" && typeof o.name === "string" && o.input && typeof o.input === "object";
  }

  function setMoist(value) {
    var n = parseNumber(value);
    els.moistNum.value = value;
    if (n != null && !Number.isNaN(n)) {
      els.moist.value = String(Math.min(55, Math.max(8, Math.round(n))));
    }
  }

  function summaryText(r) {
    if (!r || !r.ok) return "Brak poprawnego wyniku.";
    var lines = [
      "Opał — zestawienie",
      r.species.name + ", wilgotność " + fmt(r.moisture, 0) + "%",
      "Zakup: " + fmt(r.qty, 2) + " " + UNIT_LABEL[r.unit] + " (ułożenie " + fmt(r.stack, 2) + ")",
      "Lite: " + fmt(r.solid, 2) + " m³",
      "Mp ułożone: " + fmt(r.mp, 2),
      "Masa: " + fmt(r.mass, 0) + " kg",
      "Energia: " + fmt(r.kwh, 0) + " kWh (" + fmt(r.qMj, 1) + " MJ/kg)"
    ];
    if (r.kwhRoom != null) lines.push("Do pokoju przy " + fmt(r.eff, 0) + "%: " + fmt(r.kwhRoom, 0) + " kWh");
    if (r.money) {
      lines.push("Cena: " + money(r.money.total) + (r.money.perKwhRoom != null ? " → " + moneyKwh(r.money.perKwhRoom) + " za kWh w pokoju" : ""));
    }
    if (r.season) lines.push("Sezon: potrzeba " + fmt(r.season.mpNeed, 1) + " mp, koszt " + (r.season.cost != null ? money(r.season.cost) : "bez ceny") + ".");
    return lines.join("\n");
  }

  function fallbackCopy(text) {
    var area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.left = "-999px";
    document.body.appendChild(area);
    area.select();
    var ok = false;
    try { ok = document.execCommand("copy"); } catch (err) { ok = false; }
    document.body.removeChild(area);
    return ok;
  }

  function renderOffers() {
    els.clearOffers.hidden = offers.length === 0;
    if (!offers.length) {
      els.offers.innerHTML = '<li class="empty">Dodaj dwie oferty, żeby zobaczyć, która daje tańszy kilowat w pokoju.</li>';
      return;
    }
    var ranked = offers.map(function (offer) {
      var result = compute(Object.assign({}, currentSeasonInput(), offer.input));
      var key = result.ok && result.money && result.money.perKwhRoom != null
        ? result.money.perKwhRoom
        : result.ok && result.money
          ? result.money.perKwh
          : Infinity;
      return { offer: offer, result: result, key: key };
    }).sort(function (a, b) { return a.key - b.key; });
    var best = ranked.find(function (item) { return Number.isFinite(item.key); });
    els.offers.innerHTML = ranked.map(function (item) {
      var r = item.result;
      var priceLine = "Brak ceny";
      if (r.ok && r.money) {
        priceLine = r.money.perKwhRoom != null
          ? moneyKwh(r.money.perKwhRoom) + " / kWh w pokoju · " + money(r.money.total)
          : moneyKwh(r.money.perKwh) + " / kWh · " + money(r.money.total);
      }
      var meta = r.ok
        ? r.species.name + " · " + fmt(r.moisture, 0) + "% · " + fmt(r.qty, 2) + " " + UNIT_LABEL[r.unit] + " · " + fmt(r.kwh, 0) + " kWh"
        : "Nie da się przeliczyć tej oferty.";
      var badge = best && best.offer.id === item.offer.id ? ' <span class="badge">najtańsza</span>' : "";
      return '<li><article class="offer"><h3>' + escapeHtml(item.offer.name) + badge + "</h3><p>" + escapeHtml(meta) + '</p><p class="price">' + escapeHtml(priceLine) + '</p><div class="rowbtns"><button type="button" class="ghost" data-load="' + escapeHtml(item.offer.id) + '">Wczytaj</button><button type="button" class="ghost" data-del="' + escapeHtml(item.offer.id) + '">Usuń</button></div></article></li>';
    }).join("");
  }

  function currentSeasonInput() {
    return {
      power: els.power.value,
      hours: els.hours.value,
      days: els.days.value,
      eff: els.eff.value
    };
  }

  function escapeHtml(value) {
    var map = {
      "&": "&" + "amp;",
      "<": "&" + "lt;",
      ">": "&" + "gt;",
      '"': "&" + "quot;",
      "'": "&" + "#39;"
    };
    return String(value).replace(/[&<>"']/g, function (ch) { return map[ch]; });
  }

  function addOffer() {
    var result = compute(currentInput());
    if (!result.ok) {
      els.offerMsg.textContent = result.errors.join(" ");
      return;
    }
    var name = els.offerName.value.trim() || (result.species.name + " " + fmt(result.qty, 1));
    offers.push({
      id: Date.now().toString(36) + Math.random().toString(16).slice(2, 8),
      name: name.slice(0, 60),
      input: {
        species: result.species.id,
        moisture: String(result.moisture),
        qty: String(result.qty),
        unit: result.unit,
        stackFill: String(result.stack),
        price: els.price.value
      }
    });
    if (offers.length > 20) offers = offers.slice(offers.length - 20);
    els.offerMsg.textContent = "Dodano „" + name.slice(0, 60) + "”.";
    renderOffers();
    scheduleSave();
  }

  function applyOffer(offer) {
    var input = offer.input;
    if (findSpecies(input.species)) els.species.value = input.species;
    if (input.moisture != null) setMoist(String(input.moisture));
    if (input.qty != null) els.qty.value = String(input.qty);
    if (input.unit && UNIT_LABEL[input.unit]) els.unit.value = input.unit;
    if (input.stackFill != null) els.stack.value = String(input.stackFill).replace(".", ",");
    els.price.value = input.price == null ? "" : String(input.price);
    els.offerName.value = offer.name;
    render();
    renderOffers();
  }

  fillSpecies();
  loadStore();

  ["qty", "unit", "stack", "price", "power", "hours", "days", "eff", "species"].forEach(function (id) {
    els[id].addEventListener("input", function () { render(); renderOffers(); });
    els[id].addEventListener("change", function () { render(); renderOffers(); });
  });

  els.moist.addEventListener("input", function () {
    els.moistNum.value = els.moist.value;
    render();
    renderOffers();
  });
  els.moistNum.addEventListener("input", function () {
    setMoist(els.moistNum.value);
    render();
    renderOffers();
  });

  els.presets.forEach(function (btn) {
    btn.addEventListener("click", function () {
      var fill = btn.getAttribute("data-fill");
      els.stack.value = String(fill).replace(".", ",");
      render();
      renderOffers();
    });
  });

  els.addOffer.addEventListener("click", addOffer);
  els.clearOffers.addEventListener("click", function () {
    offers = [];
    els.offerMsg.textContent = "Lista wyczyszczona.";
    renderOffers();
    scheduleSave();
  });
  els.offers.addEventListener("click", function (event) {
    var target = event.target.closest("button");
    if (!target) return;
    var id = target.getAttribute("data-del") || target.getAttribute("data-load");
    if (!id) return;
    var offer = offers.find(function (item) { return item.id === id; });
    if (target.hasAttribute("data-del")) {
      offers = offers.filter(function (item) { return item.id !== id; });
      els.offerMsg.textContent = "Usunięto ofertę.";
      renderOffers();
      scheduleSave();
    } else if (offer) {
      applyOffer(offer);
      document.getElementById("zakup").scrollIntoView({ behavior: "smooth", block: "start" });
    }
  });

  els.copy.addEventListener("click", function () {
    var text = summaryText(lastResult);
    var done = function (ok) {
      els.copyNote.textContent = ok ? "Skopiowane." : "Nie udało się skopiować. Zaznacz tekst ręcznie.";
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(fallbackCopy(text)); });
    } else {
      done(fallbackCopy(text));
    }
  });

  document.getElementById("zakup").addEventListener("submit", function (e) { e.preventDefault(); });
  document.getElementById("sezon").addEventListener("submit", function (e) { e.preventDefault(); });

  render();
  renderOffers();
})();

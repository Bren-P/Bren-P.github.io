(function () {
  "use strict";

  var C = window.NrzSrz;
  if (!C) {
    return;
  }

  var stemsEl = document.getElementById("stems");
  var addStemBtn = document.getElementById("add-stem");
  var palmEl = document.getElementById("palm");
  var woodyNrz = document.getElementById("woody-nrz");
  var palmNrz = document.getElementById("palm-nrz");
  var srzSection = document.getElementById("srz-section");
  var srzMethodBlock = document.getElementById("srz-method-block");
  var entersSrzWrap = document.getElementById("enters-srz-wrap");
  var encroachLabel = document.getElementById("encroach-label");
  var copyBtn = document.getElementById("copy");
  var copiedEl = document.getElementById("copied");
  var copiedTimer = null;
  var stemSerial = 0;

  function escapeHtml(s) {
    return String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function stemCount() {
    return stemsEl.querySelectorAll(".stem-row").length;
  }

  function addStem(value, unit) {
    stemSerial += 1;
    var n = stemCount() + 1;
    var row = document.createElement("div");
    row.className = "stem-row";
    row.innerHTML =
      '<div>' +
        '<label class="stem-label" for="stem-' + stemSerial + '">Stem ' + n + ' DSH</label>' +
        '<input type="number" id="stem-' + stemSerial + '" class="stem-value" min="0" step="any" inputmode="decimal"' +
          (value !== undefined && value !== null && value !== "" ? ' value="' + escapeHtml(value) + '"' : "") +
        ">" +
      "</div>" +
      '<select class="unit stem-unit" aria-label="Unit for stem ' + n + '">' +
        '<option value="cm"' + (unit !== "m" ? " selected" : "") + ">cm</option>" +
        '<option value="m"' + (unit === "m" ? " selected" : "") + ">m</option>" +
      "</select>" +
      '<button type="button" class="remove-stem">Remove</button>';
    stemsEl.appendChild(row);
    row.querySelector(".remove-stem").addEventListener("click", function () {
      if (stemCount() === 1) return;
      row.remove();
      relabelStems();
      render();
    });
    row.querySelector(".stem-value").addEventListener("input", render);
    row.querySelector(".stem-unit").addEventListener("change", render);
    relabelStems();
    render();
  }

  function relabelStems() {
    var rows = stemsEl.querySelectorAll(".stem-row");
    rows.forEach(function (row, i) {
      var label = row.querySelector(".stem-label");
      var select = row.querySelector(".stem-unit");
      var input = row.querySelector(".stem-value");
      var n = i + 1;
      if (label && input) {
        label.textContent = "Stem " + n + " DSH";
        label.setAttribute("for", input.id);
      }
      if (select) select.setAttribute("aria-label", "Unit for stem " + n);
      var btn = row.querySelector(".remove-stem");
      if (btn) {
        btn.disabled = rows.length === 1;
        btn.hidden = rows.length === 1;
      }
    });
    srzMethodBlock.hidden = rows.length < 2 || palmEl.checked;
  }

  function setPalmMode(on) {
    woodyNrz.hidden = on;
    srzSection.hidden = on;
    palmNrz.hidden = !on;
    entersSrzWrap.hidden = on;
    srzMethodBlock.hidden = on || stemCount() < 2;
    var woodyInputs = woodyNrz.querySelectorAll("input, select, button, textarea");
    var srzInputs = srzSection.querySelectorAll("input, select, textarea");
    woodyInputs.forEach(function (el) { el.disabled = on; });
    srzInputs.forEach(function (el) { el.disabled = on; });
    document.getElementById("palm-radius").disabled = !on;
    document.getElementById("palm-reason").disabled = !on;
    document.getElementById("enters-srz").disabled = on;
  }

  function encroachMode() {
    var checked = document.querySelector('input[name="encroach-mode"]:checked');
    return checked && checked.value === "area" ? "area" : "percent";
  }

  function updateEncroachLabel() {
    encroachLabel.textContent = encroachMode() === "area" ? "Encroachment area (m²)" : "Encroachment (%)";
  }

  function setPromptForD(on) {
    var field = document.getElementById("buttress-field");
    var hint = document.getElementById("prompt-d-hint");
    var input = document.getElementById("buttress-d");
    field.classList.toggle("prompt-d", !!on);
    hint.hidden = !on;
    if (on) input.setAttribute("aria-invalid", "true");
    else input.removeAttribute("aria-invalid");
  }

  function setTreeLine(treeId, species) {
    var el = document.getElementById("tree-line");
    var has = (treeId && String(treeId).trim()) || (species && String(species).trim());
    if (!has) {
      el.hidden = true;
      el.innerHTML = "";
      return;
    }
    el.innerHTML = C.treeLabelHtml(treeId, species);
    el.hidden = false;
  }

  function setParagraphDisplay(plain, species, isEmpty) {
    var paragraph = document.getElementById("paragraph");
    if (isEmpty || !plain) {
      paragraph.textContent = "The paragraph appears here once the NRZ can be calculated. Use Copy to paste it into a report draft.";
      paragraph.className = "paragraph-box empty";
      copyBtn.disabled = true;
      return;
    }
    paragraph.innerHTML = C.paragraphDisplayHtml(plain, species);
    paragraph.className = "paragraph-box";
    copyBtn.disabled = false;
  }

  function gather() {
    var palm = palmEl.checked;
    var stemsM = [];
    stemsEl.querySelectorAll(".stem-row").forEach(function (row) {
      var raw = row.querySelector(".stem-value").value;
      var unit = row.querySelector(".stem-unit").value;
      if (String(raw).trim() === "") return;
      stemsM.push(C.toMetres(raw, unit));
    });
    var dRaw = document.getElementById("buttress-d").value;
    var dM = String(dRaw).trim() === "" ? null : C.toMetres(dRaw, document.getElementById("buttress-unit").value);
    var palmRaw = document.getElementById("palm-radius").value;
    var palmRadiusM = String(palmRaw).trim() === "" ? null : Number(palmRaw);
    var encRaw = document.getElementById("encroach-value").value;
    var encroachValue = String(encRaw).trim() === "" ? null : Number(encRaw);
    return {
      palm: palm,
      palmRadiusM: palmRadiusM,
      palmReason: document.getElementById("palm-reason").value,
      stemsM: stemsM,
      dM: dM,
      srzMethod: document.getElementById("srz-method").value,
      srzMethodReason: document.getElementById("srz-method-reason").value,
      encroachMode: encroachMode(),
      encroachValue: encroachValue,
      entersSrz: document.getElementById("enters-srz").checked,
      recentEncroachments: document.getElementById("recent").checked,
      treeId: document.getElementById("tree-id").value,
      species: document.getElementById("species").value,
    };
  }

  function setList(el, items) {
    el.innerHTML = "";
    if (!items || !items.length) {
      el.hidden = true;
      return;
    }
    items.forEach(function (item) {
      var li = document.createElement("li");
      li.textContent = typeof item === "string" ? item : item.text;
      el.appendChild(li);
    });
    el.hidden = false;
  }

  function figure(label, value, sub) {
    var div = document.createElement("div");
    div.className = "figure";
    var l = document.createElement("div");
    l.className = "lbl";
    l.textContent = label;
    var v = document.createElement("div");
    v.className = "val";
    v.textContent = value;
    div.appendChild(l);
    div.appendChild(v);
    if (sub) {
      var s = document.createElement("div");
      s.className = "sub";
      s.textContent = sub;
      div.appendChild(s);
    }
    return div;
  }

  function classLabel(cls) {
    if (cls === "minor") return "Minor";
    if (cls === "moderate") return "Moderate";
    if (cls === "major") return "Major";
    return cls;
  }

  function niceScale(maxR) {
    var targets = [1, 2, 5, 10, 15];
    var want = maxR / 3;
    var best = targets[0];
    targets.forEach(function (t) {
      if (Math.abs(t - want) < Math.abs(best - want) && t < maxR * 0.9) best = t;
    });
    if (best >= maxR) best = targets[0];
    return best;
  }

  function renderDiagram(result) {
    var svg = document.getElementById("diagram");
    var wrap = document.getElementById("diagram-wrap");
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    if (!result || !result.ok || !result.nrz) {
      wrap.hidden = true;
      return;
    }

    var NS = "http://www.w3.org/2000/svg";
    var nrzR = result.nrz.radiusDisplay;
    var srzR = result.srz && result.srz.ok ? result.srz.radiusDisplay : 0;
    var maxR = Math.max(nrzR, srzR, 2);
    var cx = 180;
    var cy = 168;
    var plotR = 128;
    var scale = plotR / maxR;
    var stemR;
    if (result.palm) {
      stemR = Math.max(3, 0.1 * scale);
    } else if (result.dshMetres) {
      stemR = Math.max(3, (result.dshMetres / 2) * scale);
    } else {
      stemR = 3;
    }

    function el(name, attrs) {
      var node = document.createElementNS(NS, name);
      Object.keys(attrs || {}).forEach(function (k) {
        node.setAttribute(k, attrs[k]);
      });
      return node;
    }

    var title = el("title", { id: "diagram-title" });
    title.textContent = "NRZ and SRZ shown to scale around the stem";
    var desc = el("desc", { id: "diagram-desc" });
    var descParts = ["NRZ radius " + C.format1(nrzR) + " metres"];
    if (srzR) descParts.push("indicative SRZ radius " + C.format1(srzR) + " metres");
    desc.textContent = descParts.join("; ") + ".";
    svg.appendChild(title);
    svg.appendChild(desc);

    svg.appendChild(el("rect", { x: 0, y: 0, width: 360, height: 360, fill: "#f7f4ee", rx: 8 }));

    // Light ground ticks
    for (var g = 1; g <= 4; g++) {
      var gr = (maxR / 4) * g * scale;
      svg.appendChild(el("circle", {
        cx: cx, cy: cy, r: gr,
        fill: "none",
        stroke: "#e0d9cc",
        "stroke-width": "1",
      }));
    }

    svg.appendChild(el("circle", {
      cx: cx, cy: cy, r: nrzR * scale,
      fill: "rgba(28, 92, 60, 0.12)",
      stroke: "#1c5c3c",
      "stroke-width": "2",
    }));

    if (srzR) {
      svg.appendChild(el("circle", {
        cx: cx, cy: cy, r: srzR * scale,
        fill: "rgba(154, 79, 31, 0.16)",
        stroke: "#9a4f1f",
        "stroke-width": "2",
      }));
    }

    svg.appendChild(el("circle", {
      cx: cx, cy: cy, r: stemR,
      fill: "#1c2621",
    }));



    var barM = niceScale(maxR);
    var barX = 24;
    var barY = 332;
    var barW = barM * scale;
    svg.appendChild(el("line", {
      x1: barX, y1: barY, x2: barX + barW, y2: barY,
      stroke: "#1c2621", "stroke-width": "2",
    }));
    svg.appendChild(el("line", { x1: barX, y1: barY - 5, x2: barX, y2: barY + 5, stroke: "#1c2621", "stroke-width": "2" }));
    svg.appendChild(el("line", { x1: barX + barW, y1: barY - 5, x2: barX + barW, y2: barY + 5, stroke: "#1c2621", "stroke-width": "2" }));
    var barLabel = el("text", {
      x: barX + barW + 8,
      y: barY + 4,
      fill: "#1c2621",
      "font-size": "11",
      "font-family": "Segoe UI, Helvetica Neue, Arial, sans-serif",
    });
    barLabel.textContent = barM + " m";
    svg.appendChild(barLabel);

    var legendY = 22;
    function legendItem(x, colour, fill, label) {
      svg.appendChild(el("circle", { cx: x, cy: legendY, r: 6, fill: fill, stroke: colour, "stroke-width": "2" }));
      var t = el("text", {
        x: x + 12, y: legendY + 4, fill: "#1c2621",
        "font-size": "11",
        "font-family": "Segoe UI, Helvetica Neue, Arial, sans-serif",
      });
      t.textContent = label;
      svg.appendChild(t);
    }
    legendItem(24, "#1c5c3c", "rgba(28, 92, 60, 0.12)", "NRZ " + C.format1(nrzR) + " m");
    if (srzR) {
      legendItem(140, "#9a4f1f", "rgba(154, 79, 31, 0.16)", "SRZ " + C.format1(srzR) + " m");
      legendItem(260, "#1c2621", "#1c2621", "Stem");
    } else {
      legendItem(140, "#1c2621", "#1c2621", "Stem");
    }

    wrap.hidden = false;
  }

  function render() {
    setPalmMode(palmEl.checked);
    relabelStems();
    updateEncroachLabel();

    var input = gather();
    var result;
    var hasAny =
      (input.palm && input.palmRadiusM !== null) ||
      (!input.palm && input.stemsM.length > 0);

    var heading = document.getElementById("results-heading");
    var figures = document.getElementById("figures");
    var paragraph = document.getElementById("paragraph");

    if (!hasAny) {
      heading.textContent = input.palm
        ? "Enter an arborist-set NRZ radius of at least 2.0 m"
        : "Enter a DSH to calculate the NRZ";
      figures.hidden = true;
      figures.innerHTML = "";
      setList(document.getElementById("errors"), []);
      setList(document.getElementById("notes"), []);
      setList(document.getElementById("flags"), []);
      renderDiagram(null);
      setTreeLine("", "");
      setPromptForD(false);
      setParagraphDisplay("", "", true);
      return;
    }

    result = C.calculate(input);

    if (result.errors && result.errors.length) {
      setList(document.getElementById("errors"), result.errors);
    } else {
      setList(document.getElementById("errors"), []);
    }

    if (!result.ok || !result.nrz) {
      heading.textContent = input.palm
        ? "Enter an arborist-set NRZ radius of at least 2.0 m"
        : "Enter a valid DSH to calculate the NRZ";
      figures.hidden = true;
      figures.innerHTML = "";
      setList(document.getElementById("notes"), result.notes);
      setList(document.getElementById("flags"), []);
      renderDiagram(null);
      setTreeLine(input.treeId, input.species);
      setPromptForD(false);
      setParagraphDisplay("", "", true);
      return;
    }

    setTreeLine(input.treeId, input.species);
    setPromptForD(!!result.promptForD);

    if (result.classification) {
      heading.innerHTML = "";
      heading.appendChild(document.createTextNode("Encroachment class: "));
      var badge = document.createElement("span");
      badge.className = "badge " + result.classification.class;
      badge.textContent = classLabel(result.classification.class);
      heading.appendChild(badge);
    } else if (result.palm) {
      heading.textContent = "Arborist-set NRZ " + C.format1(result.nrz.radiusDisplay) + " m";
    } else {
      heading.textContent = "NRZ radius " + C.format1(result.nrz.radiusDisplay) + " m";
    }

    figures.innerHTML = "";
    if (!result.palm && result.dshMetres != null) {
      var dshSub = result.stemCount > 1 ? "Combined, " + result.stemCount + " stems" : "At 1.4 m";
      figures.appendChild(figure("DSH", C.formatDiameter(result.dshMetres) + " m", dshSub));
    }
    var nrzSub = result.palm ? "Arborist-set, minimum 2 m" : (result.nrz.clamp === "min" ? "Minimum applied" : result.nrz.clamp === "max" ? "Maximum applied" : "DSH × 12");
    figures.appendChild(figure("NRZ radius", C.format1(result.nrz.radiusDisplay) + " m", nrzSub));
    figures.appendChild(figure("NRZ area", C.formatArea(result.nrz.areaDisplay) + " m²", "π × radius²"));
    if (result.srz && result.srz.ok) {
      figures.appendChild(figure(
        "SRZ radius",
        C.format1(result.srz.radiusDisplay) + " m",
        result.srz.floorApplied ? "Indicative, minimum applied" : "Indicative"
      ));
    }
    if (result.encroach) {
      figures.appendChild(figure(
        "Encroachment",
        result.encroach.percentDisplay + "%",
        C.formatArea(result.encroach.areaDisplay) + " m² of the NRZ"
      ));
    }
    figures.hidden = false;

    setList(document.getElementById("notes"), result.notes);
    setList(document.getElementById("flags"), result.flags);
    renderDiagram(result);

    setParagraphDisplay(result.paragraph, input.species, !result.paragraph);
  }

  function resetForm() {
    document.getElementById("calc-form").reset();
    document.getElementById("tree-id").value = "";
    document.getElementById("species").value = "";
    document.getElementById("palm").checked = false;
    document.getElementById("palm-radius").value = "";
    document.getElementById("palm-reason").value = "";
    document.getElementById("buttress-d").value = "";
    document.getElementById("buttress-unit").value = "cm";
    document.getElementById("srz-method").value = "";
    document.getElementById("srz-method-reason").value = "";
    document.getElementById("encroach-value").value = "";
    document.getElementById("enters-srz").checked = false;
    document.getElementById("recent").checked = false;
    document.querySelector('input[name="encroach-mode"][value="percent"]').checked = true;
    stemsEl.innerHTML = "";
    stemSerial = 0;
    addStem("", "cm");
    setPalmMode(false);
    render();
  }

  function loadExample() {
    document.getElementById("tree-id").value = "Tree 1";
    document.getElementById("species").value = "Eucalyptus globulus";
    document.getElementById("palm").checked = false;
    document.getElementById("buttress-d").value = "80";
    document.getElementById("buttress-unit").value = "cm";
    document.getElementById("srz-method").value = "";
    document.getElementById("srz-method-reason").value = "";
    document.querySelector('input[name="encroach-mode"][value="percent"]').checked = true;
    document.getElementById("encroach-value").value = "8.5";
    document.getElementById("enters-srz").checked = false;
    document.getElementById("recent").checked = false;
    stemsEl.innerHTML = "";
    stemSerial = 0;
    addStem("65", "cm");
    setPalmMode(false);
    render();
  }

  function copyParagraph() {
    var text = document.getElementById("paragraph").textContent;
    if (!text || copyBtn.disabled) return;

    function showCopied() {
      copiedEl.hidden = false;
      if (copiedTimer) clearTimeout(copiedTimer);
      copiedTimer = setTimeout(function () {
        copiedEl.hidden = true;
      }, 1600);
    }

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(showCopied).catch(fallbackCopy);
    } else {
      fallbackCopy();
    }

    function fallbackCopy() {
      var ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.left = "-9999px";
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand("copy");
        showCopied();
      } catch (e) {
        // Leave the text selected so the user can copy it themselves.
      }
      document.body.removeChild(ta);
    }
  }

  addStemBtn.addEventListener("click", function () {
    var lastUnit = "cm";
    var units = stemsEl.querySelectorAll(".stem-unit");
    if (units.length) lastUnit = units[units.length - 1].value;
    addStem("", lastUnit);
  });
  palmEl.addEventListener("change", render);
  ["tree-id", "species", "palm-radius", "palm-reason", "buttress-d", "buttress-unit", "srz-method", "srz-method-reason", "encroach-value", "enters-srz", "recent"].forEach(function (id) {
    var el = document.getElementById(id);
    el.addEventListener("input", render);
    el.addEventListener("change", render);
  });
  document.querySelectorAll('input[name="encroach-mode"]').forEach(function (el) {
    el.addEventListener("change", render);
  });
  document.getElementById("load-example").addEventListener("click", loadExample);
  document.getElementById("reset").addEventListener("click", resetForm);
  copyBtn.addEventListener("click", copyParagraph);

  var params = new URLSearchParams(window.location.search);
  if (params.get("example") === "1") {
    loadExample();
  } else {
    addStem("", "cm");
    render();
  }
})();

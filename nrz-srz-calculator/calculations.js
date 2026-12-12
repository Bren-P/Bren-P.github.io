/**
 * NRZ / SRZ calculations under AS 4970:2025.
 * Uses the published formulas and clause numbers only; does not reproduce
 * clause text or figures from the Standard.
 *
 * Works in the browser and in Node (for tests).
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.NrzSrz = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var MIN_NRZ_M = 2;
  var MAX_NRZ_M = 15;
  var NRZ_FACTOR = 12;
  var MIN_SRZ_M = 1.5;
  var SRZ_FLOOR_D_M = 0.15; // floor applies when D < 0.15 m
  var MINOR_MAX_PCT = 10;
  var MODERATE_MAX_PCT = 20;

  function isFiniteNumber(n) {
    return typeof n === "number" && isFinite(n);
  }

  /** Round to one decimal place (radii and percentages). */
  function round1(n) {
    return Math.round(n * 10) / 10;
  }

  /** Format a radius or percentage to one decimal place. */
  function format1(n) {
    return round1(n).toFixed(1);
  }

  /** Format a diameter in metres to two decimal places. */
  function formatDiameter(n) {
    return (Math.round(n * 100) / 100).toFixed(2);
  }

  /** Format an area in m² to one decimal place. */
  function formatArea(n) {
    return round1(n).toFixed(1);
  }

  /** Encroachment class from the unrounded percentage alone (cl 3.3.4–3.3.6). */
  function classFromPercent(percent) {
    if (percent > MODERATE_MAX_PCT) return "major";
    if (percent > MINOR_MAX_PCT) return "moderate";
    return "minor";
  }

  /**
   * Format a percentage. Normally one decimal place.
   * Near the 10% and 20% thresholds, use enough decimals so the displayed
   * figure would be classified the same way as the unrounded value
   * (for example 10.04%, not 10.0%).
   */
  function formatPercent(percent) {
    var actual = classFromPercent(percent);
    var d;
    for (d = 1; d <= 6; d++) {
      var shown = Number(percent.toFixed(d));
      if (classFromPercent(shown) === actual) {
        return percent.toFixed(d);
      }
    }
    return String(percent);
  }

  function escapeHtml(s) {
    return String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  /**
   * Convert a user-entered diameter to metres.
   * unit is "m" or "cm". Empty or non-numeric returns null.
   * Negative or non-finite values return NaN (invalid).
   */
  function toMetres(value, unit) {
    if (value === null || value === undefined || value === "") return null;
    var n = typeof value === "number" ? value : Number(String(value).trim());
    if (!isFiniteNumber(n)) return NaN;
    if (n < 0) return NaN;
    return unit === "cm" ? n / 100 : n;
  }

  /** Combined DSH for multi-stem trees: sqrt(sum of d_i²). Appendix A. */
  function combinedDsh(diametersMetres) {
    var sumSq = 0;
    for (var i = 0; i < diametersMetres.length; i++) {
      var d = diametersMetres[i];
      if (!isFiniteNumber(d) || d < 0) return NaN;
      sumSq += d * d;
    }
    return Math.sqrt(sumSq);
  }

  /**
   * NRZ radius (cl 3.2): DSH × 12, measured from the stem centre.
   * Clamped to a minimum of 2 m and a maximum of 15 m.
   * Area is π r² using the clamped, unrounded radius; displayed radius
   * is later rounded to 0.1 m. Callers who need area to match the
   * displayed radius should use nrzAreaFromRadius(round1(radius)).
   */
  function nrzFromDsh(dshMetres) {
    if (!isFiniteNumber(dshMetres) || dshMetres < 0) {
      return { ok: false };
    }
    var raw = dshMetres * NRZ_FACTOR;
    var clamp = null;
    var radius = raw;
    if (raw < MIN_NRZ_M) {
      radius = MIN_NRZ_M;
      clamp = "min";
    } else if (raw > MAX_NRZ_M) {
      radius = MAX_NRZ_M;
      clamp = "max";
    }
    return {
      ok: true,
      raw: raw,
      radius: radius,
      radiusDisplay: round1(radius),
      clamp: clamp,
      area: Math.PI * radius * radius,
    };
  }

  /** NRZ area from a (typically already clamped/rounded) radius. */
  function nrzAreaFromRadius(radiusM) {
    return Math.PI * radiusM * radiusM;
  }

  /**
   * Indicative SRZ radius (cl 3.4): (D × 50)^0.42 × 0.64, D in metres
   * measured immediately above the root buttress. Never derived from DSH.
   * Floor of 1.5 m when D < 0.15 m. No maximum.
   */
  function srzFromD(dMetres) {
    if (!isFiniteNumber(dMetres) || dMetres < 0) {
      return { ok: false };
    }
    if (dMetres < SRZ_FLOOR_D_M) {
      return {
        ok: true,
        raw: null,
        radius: MIN_SRZ_M,
        radiusDisplay: round1(MIN_SRZ_M),
        floorApplied: true,
      };
    }
    var raw = Math.pow(dMetres * 50, 0.42) * 0.64;
    return {
      ok: true,
      raw: raw,
      radius: raw,
      radiusDisplay: round1(raw),
      floorApplied: false,
    };
  }

  /**
   * Encroachment class (cl 3.3.4–3.3.6).
   * Classification uses the unrounded percentage, so 10.04% is Moderate
   * and 20.04% is Major. percentDisplay uses enough decimals near the
   * 10% and 20% thresholds that the figure matches the class.
   * entersSrz makes the result Major regardless of percentage.
   * recentEncroachments (optional, default false): the result cannot be
   * classed as minor (cl 3.3.4); this tool then treats it as moderate.
   */
  function classifyEncroachment(percent, entersSrz, recentEncroachments) {
    if (!isFiniteNumber(percent) || percent < 0) {
      return { ok: false };
    }
    var cls;
    var clause;
    var bySrz = !!entersSrz;
    var bumped = false;

    if (bySrz || percent > MODERATE_MAX_PCT) {
      cls = "major";
      clause = "cl 3.3.6";
    } else if (percent > MINOR_MAX_PCT) {
      cls = "moderate";
      clause = "cl 3.3.5";
    } else {
      cls = "minor";
      clause = "cl 3.3.4";
    }

    if (cls === "minor" && recentEncroachments) {
      cls = "moderate";
      clause = "cl 3.3.4–3.3.5";
      bumped = true;
    }

    return {
      ok: true,
      percent: percent,
      percentDisplay: formatPercent(percent),
      class: cls,
      clause: clause,
      entersSrz: bySrz,
      bumped: bumped,
    };
  }

  function treeLabel(treeId, species) {
    var id = treeId && String(treeId).trim();
    var sp = species && String(species).trim();
    var name = id ? id : "The tree";
    return sp ? name + " (" + sp + ")" : name;
  }

  /** Same label with the species name wrapped in <em> for on-page display. */
  function treeLabelHtml(treeId, species) {
    var id = treeId && String(treeId).trim();
    var sp = species && String(species).trim();
    var name = escapeHtml(id ? id : "The tree");
    return sp ? name + " (<em>" + escapeHtml(sp) + "</em>)" : name;
  }

  /**
   * Escape a plain results paragraph and italicise the species name
   * for on-page display. The copied text stays plain.
   */
  function paragraphDisplayHtml(plain, species) {
    if (!plain) return "";
    var escaped = escapeHtml(plain);
    var sp = species && String(species).trim();
    if (!sp) return escaped;
    var needle = escapeHtml(sp);
    var idx = escaped.indexOf(needle);
    if (idx === -1) return escaped;
    return escaped.slice(0, idx) + "<em>" + needle + "</em>" + escaped.slice(idx + needle.length);
  }

  function joinSentences(parts) {
    var out = [];
    for (var i = 0; i < parts.length; i++) {
      if (parts[i]) out.push(String(parts[i]).trim());
    }
    return out.join(" ").replace(/\s+/g, " ").trim();
  }

  /**
   * Deterministic results paragraph in report style.
   * options:
   *   palm, treeId, species,
   *   dshMetres, stemCount, nrzRadius, nrzClamp,
   *   palmReason,
   *   dMetres, srzRadius, srzFloor,
   *   srzMethod, srzMethodReason,
   *   encroachPercent, entersSrz, recentEncroachments, classification
   */
  function buildParagraph(opts) {
    opts = opts || {};
    if (!isFiniteNumber(opts.nrzRadius)) return "";

    var label = treeLabel(opts.treeId, opts.species);
    var nrz = format1(opts.nrzRadius);
    var parts = [];

    if (opts.palm) {
      var palm = label + " is a palm, cycad or tree fern. The NRZ radius is set by the project arborist at " +
        nrz + " m (minimum 2 m; AS 4970:2025 cl 3.2).";
      var reason = opts.palmReason && String(opts.palmReason).trim();
      if (reason) {
        palm += " Reason: " + reason + (/\.$/.test(reason) ? "" : ".");
      }
      palm += " An SRZ is not calculated (cl 3.4).";
      parts.push(palm);
    } else {
      if (!isFiniteNumber(opts.dshMetres)) return "";
      var dsh = formatDiameter(opts.dshMetres);
      var stemCount = opts.stemCount && opts.stemCount > 1 ? opts.stemCount : 1;
      var nrzLead;
      if (stemCount > 1) {
        nrzLead = label + " has a combined DSH of " + dsh + " m (" + stemCount +
          " stems), giving an NRZ radius of " + nrz + " m";
      } else {
        nrzLead = label + " has a DSH of " + dsh + " m, giving an NRZ radius of " + nrz + " m";
      }
      if (opts.nrzClamp === "min") {
        nrzLead += " (minimum applied, AS 4970:2025 cl 3.2).";
      } else if (opts.nrzClamp === "max") {
        nrzLead += " (maximum applied, AS 4970:2025 cl 3.2).";
      } else {
        nrzLead += " (AS 4970:2025 cl 3.2).";
      }
      parts.push(nrzLead);

      if (isFiniteNumber(opts.dMetres) && isFiniteNumber(opts.srzRadius)) {
        var d = formatDiameter(opts.dMetres);
        var srz = format1(opts.srzRadius);
        var srzSent = "The trunk diameter above the root buttress is " + d + " m";
        if (opts.srzMethod) {
          srzSent += " (" + opts.srzMethod + ")";
        }
        if (opts.srzFloor) {
          srzSent += ", giving an indicative SRZ radius of " + srz + " m (minimum applied, cl 3.4).";
        } else {
          srzSent += ", giving an indicative SRZ radius of " + srz + " m (cl 3.4).";
        }
        var methodReason = opts.srzMethodReason && String(opts.srzMethodReason).trim();
        if (methodReason) {
          srzSent += " Method reason: " + methodReason + (/\.$/.test(methodReason) ? "" : ".");
        }
        parts.push(srzSent);
      }
    }

    if (opts.classification && opts.classification.ok && isFiniteNumber(opts.encroachPercent)) {
      var pct = opts.classification.percentDisplay || formatPercent(opts.classification.percent);
      var cls = opts.classification.class;
      var clause = opts.classification.clause;
      var enc;
      if (opts.palm) {
        if (opts.classification.bumped) {
          enc = "The proposed works encroach " + pct + "% of the NRZ area. On area alone this would be a minor encroachment, but recent NRZ encroachments are indicated, so it is treated as a moderate encroachment (" + clause + ").";
        } else {
          enc = "The proposed works encroach " + pct + "% of the NRZ area, which is a " + cls + " encroachment (" + clause + ").";
        }
      } else if (opts.classification.entersSrz) {
        enc = "The proposed works encroach " + pct + "% of the NRZ area and enter the SRZ, which is a major encroachment (" + clause + ").";
      } else if (opts.classification.bumped) {
        enc = "The proposed works encroach " + pct + "% of the NRZ area and are outside the SRZ. On area alone this would be a minor encroachment, but recent NRZ encroachments are indicated, so it is treated as a moderate encroachment (" + clause + ").";
      } else {
        enc = "The proposed works encroach " + pct + "% of the NRZ area and are outside the SRZ, which is a " + cls + " encroachment (" + clause + ").";
      }
      enc += " An area equivalent to the encroachment is to be added to the TPZ, unless the project arborist demonstrates the tree will remain viable.";
      parts.push(enc);
    }

    return joinSentences(parts);
  }

  /**
   * Advisory flags shown with the result. Paraphrase only; not Standard text.
   */
  function flagsFor(classification, palm, hasSrz) {
    var flags = [];
    if (!classification || !classification.ok) {
      return flags;
    }
    flags.push({
      key: "equivalent-area",
      text: "An area equal to the encroachment is to be added to the TPZ elsewhere, unless the project arborist demonstrates the tree will remain viable (cl 3.3.4–3.3.6).",
    });
    if (classification.bumped) {
      flags.push({
        key: "recent",
        text: "If ticked, the encroachment cannot be classed as minor (cl 3.3.4); this tool then treats it as moderate.",
      });
    }
    if (classification.class === "minor") {
      flags.push({
        key: "minor-protection",
        text: "Provide tree protection during the works.",
      });
    }
    if (classification.class === "moderate") {
      flags.push({
        key: "moderate-review",
        text: "Project arborist review is required. Show viability through design measures and construction controls in a TPS and TPP (cl 3.3.5, considering cl 3.3.2).",
      });
    }
    if (classification.class === "major") {
      flags.push({
        key: "major-investigation",
        text: "Explore alternative designs and/or demonstrate viability with more detailed investigation (for example minimally destructive root investigation or soil analysis), and prepare a TPS and TPP (cl 3.3.6).",
      });
      if (!palm && !hasSrz) {
        flags.push({
          key: "srz-required",
          text: "The SRZ is to be calculated when a major encroachment is proposed (cl 3.4). Enter the diameter above the root buttress.",
        });
      }
    }
    flags.push({
      key: "tpz-not-nrz",
      text: "The TPZ is set by the project arborist from the NRZ plus the cl 3.3.2 factors. The NRZ is not the fence line.",
    });
    return flags;
  }

  /**
   * Full calculation from a normalised input object.
   *
   * input.palm
   * input.palmRadiusM
   * input.palmReason
   * input.stemsM  — array of diameters in metres (empty entries omitted)
   * input.dM      — buttress diameter in metres (optional)
   * input.srzMethod
   * input.srzMethodReason
   * input.encroachMode  — "area" | "percent"
   * input.encroachValue
   * input.entersSrz
   * input.recentEncroachments
   * input.treeId
   * input.species
   */
  function calculate(input) {
    input = input || {};
    var result = {
      ok: false,
      palm: !!input.palm,
      errors: [],
      notes: [],
      dshMetres: null,
      stemCount: 0,
      nrz: null,
      srz: null,
      encroach: null,
      classification: null,
      flags: [],
      paragraph: "",
      promptForD: false,
    };

    var nrzRadius = null;
    var nrzArea = null;
    var nrzClamp = null;

    if (result.palm) {
      var pr = input.palmRadiusM;
      if (pr === null || pr === undefined || pr === "") {
        result.errors.push("Enter an arborist-set NRZ radius of at least 2.0 m.");
        return result;
      }
      if (!isFiniteNumber(pr) || pr < MIN_NRZ_M) {
        result.errors.push("The arborist-set NRZ radius must be at least 2.0 m. The NRZ is not calculated from a crown radius.");
        return result;
      }
      nrzRadius = pr;
      nrzClamp = null;
      nrzArea = nrzAreaFromRadius(round1(nrzRadius));
      result.nrz = {
        ok: true,
        source: "arborist-set",
        radius: nrzRadius,
        radiusDisplay: round1(nrzRadius),
        clamp: null,
        area: nrzArea,
        areaDisplay: round1(nrzArea),
      };
      result.notes.push("NRZ is arborist-set (minimum 2 m). An SRZ is not calculated for palms, cycads, tree ferns and the like (cl 3.2, 3.4).");
    } else {
      var stems = (input.stemsM || []).filter(function (d) {
        return d !== null && d !== undefined && d !== "";
      });
      if (stems.length === 0) {
        result.errors.push("Enter a DSH (trunk diameter at 1.4 m).");
        return result;
      }
      for (var i = 0; i < stems.length; i++) {
        if (!isFiniteNumber(stems[i]) || stems[i] < 0) {
          result.errors.push("Each stem diameter must be a number of zero or greater.");
          return result;
        }
        if (stems[i] === 0) {
          result.errors.push("Each stem diameter must be greater than zero.");
          return result;
        }
      }
      var dsh = stems.length === 1 ? stems[0] : combinedDsh(stems);
      var nrz = nrzFromDsh(dsh);
      result.dshMetres = dsh;
      result.stemCount = stems.length;
      result.nrz = nrz;
      // Area from the displayed (0.1 m) radius so the percentage matches what is shown.
      nrzRadius = nrz.radiusDisplay;
      nrzArea = nrzAreaFromRadius(nrzRadius);
      result.nrz.areaDisplay = round1(nrzArea);
      result.nrz.areaForEncroachment = nrzArea;
      nrzClamp = nrz.clamp;
      if (nrz.clamp === "min") {
        result.notes.push("NRZ radius is the 2.0 m minimum (cl 3.2). Unclamped value would be " + format1(nrz.raw) + " m.");
      } else if (nrz.clamp === "max") {
        result.notes.push("NRZ radius is the 15.0 m maximum (cl 3.2). Unclamped value would be " + format1(nrz.raw) + " m.");
      }
      if (stems.length > 1) {
        result.notes.push("Combined DSH = √(" + stems.map(function (d) { return formatDiameter(d) + "²"; }).join(" + ") + ") = " + formatDiameter(dsh) + " m (Appendix A).");
      }

      if (input.dM !== null && input.dM !== undefined && input.dM !== "") {
        if (!isFiniteNumber(input.dM) || input.dM < 0) {
          result.errors.push("The diameter above the root buttress must be a number of zero or greater.");
        } else if (input.dM === 0) {
          result.errors.push("The diameter above the root buttress must be greater than zero.");
        } else {
          result.srz = srzFromD(input.dM);
          result.srz.dMetres = input.dM;
          if (result.srz.floorApplied) {
            result.notes.push("Indicative SRZ radius is the 1.5 m minimum, applied when the diameter above the root buttress is less than 0.15 m (cl 3.4).");
          }
          result.notes.push("The SRZ radius is indicative only. Root investigation can refine it (cl 3.4).");
          if (stems.length > 1) {
            if (!input.srzMethod) {
              result.notes.push("For a multi-stem SRZ, state whether the diameter was measured around all stems or taken by the cross-sectional area method, and give a short reason (cl 3.4). The tool does not choose a method.");
            }
          }
        }
      }
    }

    if (result.nrz && result.nrz.ok !== false && nrzArea) {
      result.ok = true;
      var encVal = input.encroachValue;
      var hasEnc = encVal !== null && encVal !== undefined && encVal !== "";
      if (hasEnc) {
        if (!isFiniteNumber(encVal) || encVal < 0) {
          result.errors.push("Encroachment must be a number of zero or greater.");
          result.ok = result.errors.length === 0;
        } else {
          var percent;
          var area;
          if (input.encroachMode === "area") {
            area = encVal;
            percent = (area / nrzArea) * 100;
          } else {
            percent = encVal;
            area = (percent / 100) * nrzArea;
          }
          var entersSrz = result.palm ? false : !!input.entersSrz;
          var classification = classifyEncroachment(percent, entersSrz, !!input.recentEncroachments);
          result.encroach = {
            mode: input.encroachMode === "area" ? "area" : "percent",
            area: area,
            areaDisplay: round1(area),
            percent: percent,
            percentDisplay: classification.percentDisplay,
          };
          result.classification = classification;
          var hasSrz = !!(result.srz && result.srz.ok);
          result.flags = flagsFor(classification, result.palm, hasSrz);
          result.promptForD = !result.palm && classification.class === "major" && !hasSrz;
        }
      }
    }

    result.paragraph = buildParagraph({
      palm: result.palm,
      treeId: input.treeId,
      species: input.species,
      dshMetres: result.dshMetres,
      stemCount: result.stemCount,
      nrzRadius: result.nrz ? result.nrz.radiusDisplay || round1(nrzRadius) : null,
      nrzClamp: nrzClamp,
      palmReason: input.palmReason,
      dMetres: result.srz ? result.srz.dMetres : null,
      srzRadius: result.srz && result.srz.ok ? result.srz.radiusDisplay : null,
      srzFloor: result.srz ? result.srz.floorApplied : false,
      srzMethod: srzMethodLabel(input.srzMethod),
      srzMethodReason: input.srzMethodReason,
      encroachPercent: result.encroach ? result.encroach.percent : null,
      entersSrz: result.classification ? result.classification.entersSrz : false,
      recentEncroachments: result.classification ? result.classification.bumped : false,
      classification: result.classification,
    });

    return result;
  }

  function srzMethodLabel(method) {
    if (method === "around-all-stems") return "measured around all stems";
    if (method === "cross-sectional-area") return "cross-sectional area method";
    return "";
  }

  return {
    MIN_NRZ_M: MIN_NRZ_M,
    MAX_NRZ_M: MAX_NRZ_M,
    MIN_SRZ_M: MIN_SRZ_M,
    SRZ_FLOOR_D_M: SRZ_FLOOR_D_M,
    round1: round1,
    format1: format1,
    formatDiameter: formatDiameter,
    formatArea: formatArea,
    formatPercent: formatPercent,
    classFromPercent: classFromPercent,
    escapeHtml: escapeHtml,
    toMetres: toMetres,
    combinedDsh: combinedDsh,
    nrzFromDsh: nrzFromDsh,
    nrzAreaFromRadius: nrzAreaFromRadius,
    srzFromD: srzFromD,
    classifyEncroachment: classifyEncroachment,
    treeLabel: treeLabel,
    treeLabelHtml: treeLabelHtml,
    paragraphDisplayHtml: paragraphDisplayHtml,
    buildParagraph: buildParagraph,
    flagsFor: flagsFor,
    calculate: calculate,
    srzMethodLabel: srzMethodLabel,
  };
});

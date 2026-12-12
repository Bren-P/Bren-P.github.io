# NRZ / SRZ calculator (draft)

A single-page, offline tool that calculates indicative Nominal Root Zone (NRZ) and Structural Root Zone (SRZ) radii, and classifies NRZ encroachment, under AS 4970:2025. It is meant for later hosting on GitHub Pages. Nothing has been published yet.

Open `index.html` in a browser, or run a local server from this folder:

```bash
python3 -m http.server 8080
```

There is no build step, and the page makes no network calls. To load the worked example used in the tests, add `?example=1` to the address or press **Load example**.

## What it does

- **NRZ (cl 3.2).** Radius = DSH × 12 from the stem centre, with DSH entered in metres or centimetres. The radius is limited to 2 m–15 m, and a note is shown when a limit applies. Multi-stem trees use combined DSH = √(sum of each diameter²) (Appendix A). Every stem entered is used.
- **SRZ (cl 3.4).** Indicative radius = (D × 50)^0.42 × 0.64, where D is the diameter immediately above the root buttress, entered separately and never taken from DSH. A 1.5 m minimum applies when D is less than 0.15 m. There is no maximum. For multi-stem trees the arborist must name the method (measurement around all stems, or the cross-sectional area method) and give a short reason.
- **Encroachment (cl 3.3.4–3.3.6).** Enter an area (m²) or a percentage. Percentage = encroachment area ÷ NRZ area × 100. Ticking “Does the encroachment enter the SRZ?” makes the result major. An optional “Recent NRZ encroachments?” box, off by default: if ticked, the encroachment cannot be classed as minor (cl 3.3.4); this tool then treats it as moderate. The tool lists the follow-up flags for each class, and always notes that the TPZ is set by the project arborist from the NRZ plus the cl 3.3.2 factors — the NRZ is not the fence line.
- **Palms, cycads and tree ferns.** The NRZ is arborist-set, with a minimum of 2 m and a reason field. An SRZ is not calculated. Crown radius + 1 m is not used.
- A results paragraph is generated on the page (no API) in report style, with a **Copy** button. Tree ID and species are optional inputs. A simple SVG diagram shows the NRZ and SRZ circles to scale around the stem.

Radii are rounded to 0.1. Percentages are shown to 0.1, or to enough decimals near the 10% and 20% thresholds that the displayed figure matches the class (classification uses the unrounded percentage). Outputs are labelled NRZ and SRZ, not TPZ.

## Tests

From this folder:

```bash
node test.js
```

The tests check the worked example (DSH 0.65 m → NRZ 7.8 m; D 0.80 m → SRZ 3.0 m; 8.5% outside the SRZ is minor, and the paragraph matches the specified wording), the 2 m and 15 m NRZ clamps, the 1.5 m SRZ floor, combined DSH for stems of 0.4 m and 0.3 m, classification at 10%, 10.04%, 10.1%, 20%, 20.04% and 20.1% and with the SRZ box ticked, and a prompt to enter D when the class is major and no buttress diameter has been given.

## Disclaimer

Indicative only. This tool does not replace an assessment by a qualified project arborist. Check AS 4970:2025 itself.

The page cites clause numbers and uses the published formulas. It does not reproduce clause text or figures from the Standard. A licensed copy of the Standard is required for professional work.

## Credit

Built with Grok. Draft for review.

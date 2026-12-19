<p align="center">
  <img src="assets/cover.png" alt="What the bomb cost" width="320" height="320">
</p>

<h1 align="center">What the bomb cost</h1>

<p align="center">By Henrique Barbosa</p>

<p align="center">
  The opportunity cost of US nuclear weapons spending, 1940 to 1996, drawn to scale.
</p>

---

The United States spent at least $8.4 trillion on nuclear weapons from 1940 to 1996, or $10.2 trillion counting defense against nuclear attack (2025 dollars). The site draws that total to scale, one pixel per billion dollars, beside five areas of federal spending. The reader can then divide the same money between schools, solar power, science, health and transport, and compute how much deterrence would have had to reduce the risk of a great-power war for the spending to break even.

Every number is computed in the browser from the files in `data/`. Sources, assumptions and limits are on the [methodology page](methodology.html).

## Run it locally

Static site, no build step. Browsers block reading local files, so serve the folder:

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Structure

| Path | Contents |
|---|---|
| `index.html` | Main page |
| `methodology.html` | Sources, definitions and limits |
| `css/scroll.css` | Styles for both pages |
| `js/scroll.js` | All computation and interaction |
| `data/g.json` | Nuclear spending by category, deflator, layers |
| `data/benchmarks.json` | Federal outlays by function, 1940 to 1996 (Brookings and OMB) |
| `data/unit_costs.json` | Cost per student-year and per watt of solar |
| `data/war_cost.json` | Inputs for the deterrence break-even |
| `assets/fonts/` | Big Shoulders Display and Courier Prime (SIL Open Font License) |
| `assets/cover.png` | Cover image |

## Principles

- Data lives in JSON with its source beside each block; the code only reads it.
- The total is a minimum estimate and is presented as one.
- Where sources disagree, the files keep both values.

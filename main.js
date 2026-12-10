const width = 600;
const height = 600;
const margin = { top: 20, bottom: 40, left: 50, right: 20 };
const legendWidthAllowance = 250;

// color brewer colors:
const CHECKLIST_NEGATIVE = "#1b9e77";
const CHECKLIST_POSITIVE = "#d95f02";
const BIRD = "#7570b3";

let observations;
let checklists;
let birds;
let heatmapNaive;
let subsampledPoints;

heatmapNaive = await d3.json("data/subsampling/heatmap_naive.json");
subsampledPoints = await d3.json("data/subsampling/subsample_cache.json");
const modelCache = await d3.json("data/subsampling/model_cache.json");

try {
  [observations, checklists, birds] = await Promise.all([
    d3.csv("data/subsampling/observations.csv", d3.autoType),
    d3.csv("data/subsampling/checklists.csv", d3.autoType),
    d3.csv("data/subsampling/birds.csv", d3.autoType),
  ]);
} catch (error) {
  console.error("Could not successfully load CSV files:", error);
}

let rendered_checklists;
let rendered_birds;

// ========= After Data Loaded =========
const svg = d3.select("#vis")
  .append("svg")
  .attr("width", width + legendWidthAllowance)
  .attr("height", height)
  .attr("viewBox", `0 0 ${width + legendWidthAllowance} ${height}`);

let x = d3.scaleLinear()
  .domain([0, width])
  .range([margin.left, width - margin.right]);

let y = d3.scaleLinear()
  .domain([0, height])
  .range([height - margin.bottom, margin.top]);

function renderBaseVisualization(svg, renderActualBirdPositionsLegend = true) {
  const wetlandLocations = [
    [150.0, 420.0],
    [430.0, 180.0],
    [480.0, 500.0],
    [100.0, 120.0],
    [300.0, 300.0],
    [520.0, 330.0],
    [250.0, 560.0],
    [280.0, 70.0],
  ];
  renderPlot(svg);

  // add the legend to the right
  const legendItems = [
    { key: "detections", label: "Checklists With Detections", color: CHECKLIST_POSITIVE, shape: "rect" },
    { key: "nondetections", label: "Checklists Without Detections", color: CHECKLIST_NEGATIVE, shape: "triangle" },
    renderActualBirdPositionsLegend && {
      key: "birds",
      label: "Where Bird Lives",
      color: BIRD,
      shape: "circle"
    }
  ].filter(Boolean);

  const legend = svg.append("g")
    .attr("class", "legend")
    .attr("transform", `translate(${width}, ${margin.top})`);

  const legendRow = legend.selectAll("g")
    .data(legendItems)
    .join("g")
      .attr("class", "legend-row")
      .attr("transform", (d, i) => `translate(0, ${i * 25})`);

  if (renderActualBirdPositionsLegend) {
    legendRow.append("circle")
      .attr("cx", 6)
      .attr("cy", 6)
      .attr("r", d => d.shape === "circle" ? 6 : 0)
      .attr("fill", d => d.color);
  }

  legendRow.append("rect")
    .attr("x", 0)
    .attr("y", 0)
    .attr("width", d => d.shape === "rect" ? 12 : 0)
    .attr("height", d => d.shape === "rect" ? 12 : 0)
    .attr("fill", d => d.color);

  legendRow.append("path")
    .attr("d", d3.symbol().type(d3.symbolTriangle).size(100))
    .attr("transform", d => d.shape === "triangle"
      ? "translate(6,6)"
      : "translate(-100,-100)")
    .attr("fill", d => d.color);

  legendRow.append("text")
    .attr("x", 20)
    .attr("y", 10)
    .text(d => d.label);
  
  // END OF LEGEND

  const iconSize = 100;

  svg.selectAll("image.wetland-icon")
    .data(wetlandLocations)
    .join("image")
      .attr("class", "wetland-icon")
      .attr("href", "assets/wetland_icon.svg")
      .attr("width", iconSize)
      .attr("height", iconSize)
      .attr("x", d => x(d[0]) - iconSize / 2)
      .attr("y", d => y(d[1]) - iconSize / 2);

  
}

function renderPlot(svg) {
  // Axes
  svg.append("g")
    .attr("transform", `translate(0,${height - margin.bottom})`)
    .call(d3.axisBottom(x));
    
  svg.append("g")
    .attr("transform", `translate(${margin.left},0)`)
    .call(d3.axisLeft(y));
}

renderBaseVisualization(svg);
function isChecklistDetection(d) {
  return d.detected === true ||
    d.detected === "True" ||
    d.detected === "true" ||
    Number(d.n_detected) > 0;
}

function renderChecklists() {
  const detections = rendered_checklists.filter(isChecklistDetection);
  const nonDetections = rendered_checklists.filter(d => !isChecklistDetection(d));

  svg.selectAll("rect.checklist-detection")
    .data(detections, d => d.checklist_id)
    .join("rect")
      .attr("class", "checklist-detection")
      .attr("x", d => x(d.x) - 2.5)
      .attr("y", d => y(d.y) - 2.5)
      .attr("width", 5)
      .attr("height", 5)
      .attr("fill", CHECKLIST_POSITIVE)
      .attr("opacity", 1.0);

  const triangle = d3.symbol()
    .type(d3.symbolTriangle)
    .size(45);

  svg.selectAll("path.checklist-nondetection")
    .data(nonDetections, d => d.checklist_id)
    .join("path")
      .attr("class", "checklist-nondetection")
      .attr("d", triangle)
      .attr("transform", d => `translate(${x(d.x)},${y(d.y)})`)
      .attr("fill", CHECKLIST_NEGATIVE)
      .attr("opacity", 1.0);
}

// Bird data
function renderBirds() {
  svg.selectAll("circle.bird")
    .data(rendered_birds, d => d.bird_id)
    .join("circle")
      .attr("class", "bird")
      .attr("cx", d => x(d.x))
      .attr("cy", d => y(d.y))
      .attr("r", 3)
      .attr("fill", BIRD)
      .attr("opacity", 1.0);
}

// ========= Checkbox Interactivity =========
function changeDisplayedData() {
  const showBirds = d3.select("#choices input[value=birds]").property("checked");
  const showDetections = d3.select("#choices input[value=detections]").property("checked");
  const showNonDetections = d3.select("#choices input[value=nondetections]").property("checked");

  rendered_birds = showBirds ? birds : [];
  rendered_checklists = checklists.filter(d =>
    (showDetections && isChecklistDetection(d)) ||
    (showNonDetections && !isChecklistDetection(d))
  );

  renderChecklists();
  renderBirds();

  // Fade legend entries whose checkbox is unchecked (main plot only).
  const checkedByKey = {
    birds: showBirds,
    detections: showDetections,
    nondetections: showNonDetections,
  };
  svg.selectAll("g.legend-row")
    .attr("opacity", d => checkedByKey[d.key] ? 1 : 0.3);
}

rendered_checklists = [];
rendered_birds = [];
changeDisplayedData();
d3.select("#choices").on("change", changeDisplayedData);

d3.selectAll("#choices")
  .style("margin-left", "50px")
  .style("display", "flex");
d3.selectAll("#choices .checkbox")
  .style("margin-right", "20px");

// ========= Reusable Heatmap =========

// Shared color scale for probability heatmaps. The domain is fixed at [0, 1]
// and partitioned into eight equal categories for consistent model comparisons.
const HEATMAP_DOMAIN = [0, 1];
const HEATMAP_COLORS = [
  "#ffffcc",
  "#ffeda0",
  "#fed976",
  "#feb24c",
  "#fd8d3c",
  "#fc4e2a",
  "#e31a1c",
  "#b10026",
];
const heatmapColor = d3.scaleLinear()
  .domain(d3.range(HEATMAP_COLORS.length).map(i => i / (HEATMAP_COLORS.length - 1)))
  .range(HEATMAP_COLORS)
  .interpolate(d3.interpolateRgb);

// Legend spans the same width as the heatmap grid.
const legendWidth = width - margin.left - margin.right;
const legendHeight = 10;

function renderHeatmap(dataset, containerSelector) {
  const heatmapHeight = height + 50;

  const heatmapSvg = d3.select(containerSelector)
    .selectAll("svg")
    .data([dataset])
    .join("svg")
      .attr("width", width)
      .attr("height", heatmapHeight)
      .attr("viewBox", `0 0 ${width} ${heatmapHeight}`);
  if (dataset !== null) {
    const cellSize = dataset.cell_size;

    const cells = dataset.values.flatMap((rowValues, row) =>
      rowValues.map((p, col) => ({ row, col, p }))
    );
    const gradientId = `heatmap-gradient-${containerSelector.replace(/[^a-zA-Z0-9]/g, "-")}`;

    heatmapSvg.selectAll("g.cells")
      .data([null])
      .join("g")
        .attr("class", "cells")
      .selectAll("rect.cell")
      .data(cells, d => `${d.row}-${d.col}`)
      .join("rect")
        .attr("class", "cell")
        .attr("x", d => x(d.col * cellSize))
        .attr("y", d => y((d.row + 1) * cellSize))
        .attr("width", x(cellSize) - x(0))
        .attr("height", y(0) - y(cellSize))
        .attr("fill", d => heatmapColor(d.p));
      // .append("title")
      //   .text(d =>
      //     `x: ${d.col * cellSize}–${(d.col + 1) * cellSize}, ` +
      //     `y: ${d.row * cellSize}–${(d.row + 1) * cellSize}\n` +
      //     `Probability of Seeing Bird: ${d.p.toFixed(3)}`
      //   );

    // Create a tooltip outside the SVG and attach it to individual heatmap cells.
    const heatmapContainer = d3.select(containerSelector)
      .style("position", "relative");

    const tooltip = heatmapContainer.selectAll("div.heatmap-tooltip")
      .data([null])
      .join("div")
        .attr("class", "heatmap-tooltip")
        .style("position", "absolute")
        .style("visibility", "hidden")
        .style("pointer-events", "none")
        .style("background", "white")
        .style("border", "1px solid #333")
        .style("border-radius", "3px")
        .style("padding", "6px")
        .style("font-size", "12px");

    heatmapSvg.selectAll("rect.cell")
      .on("mouseover", function() {
        tooltip.style("visibility", "visible");
      })
      .on("mousemove", function(event, d) {
        const [mouseX, mouseY] = d3.pointer(event, heatmapContainer.node());

        tooltip
          .html(
            `x: ${d.col * cellSize}–${(d.col + 1) * cellSize}<br>` +
            `y: ${d.row * cellSize}–${(d.row + 1) * cellSize}<br>` +
            `Probability of Checklist Detecting Bird: ${d.p.toFixed(3)}`
          )
          .style("left", `${mouseX + 10}px`)
          .style("top", `${mouseY - 30}px`);
      })
      .on("mouseout", function() {
        tooltip.style("visibility", "hidden");
      });

    const legendX = d3.scaleLinear()
      .domain(HEATMAP_DOMAIN)
      .range([0, legendWidth]);

    const legend = heatmapSvg.selectAll("g.legend")
      .data([null])
      .join("g")
        .attr("class", "legend")
        .attr("transform", `translate(${margin.left},${height})`);

    const defs = heatmapSvg.selectAll("defs")
      .data([null])
      .join("defs");

    const gradient = defs.selectAll(`linearGradient#${gradientId}`)
      .data([null])
      .join("linearGradient")
        .attr("id", gradientId);

    const gradientStops = HEATMAP_COLORS.map((color, i) => ({
      offset: i / (HEATMAP_COLORS.length - 1),
      color,
    }));

    gradient.selectAll("stop")
      .data(gradientStops)
      .join("stop")
        .attr("offset", d => `${d.offset * 100}%`)
        .attr("stop-color", d => d.color);

    legend.selectAll("rect.legend-bar")
      .data([null])
      .join("rect")
        .attr("class", "legend-bar")
        .attr("width", legendWidth)
        .attr("height", legendHeight)
        .attr("fill", `url(#${gradientId})`);

    legend.selectAll("g.legend-axis")
      .data([null])
      .join("g")
        .attr("class", "legend-axis")
        .attr("transform", `translate(0,${legendHeight})`)
        .call(
          d3.axisBottom(legendX)
            .tickValues(d3.range(9).map(i => i / 8))
            .tickFormat(d3.format(".3~f"))
            .tickSizeOuter(0)
        );

    legend.selectAll("text.legend-label")
      .data([null])
      .join("text")
        .attr("class", "legend-label")
        .attr("x", legendWidth / 2)
        .attr("y", legendHeight + 34)
        .attr("text-anchor", "middle")
        .attr("font-size", 12)
        .text("Probability of Checklist Detecting Bird");
  }

  heatmapSvg.selectAll("g.x-axis")
  .data([null])
  .join("g")
    .attr("class", "x-axis")
    .attr("transform", `translate(0,${height - margin.bottom})`)
    .call(d3.axisBottom(x));

  heatmapSvg.selectAll("g.y-axis")
    .data([null])
    .join("g")
      .attr("class", "y-axis")
      .attr("transform", `translate(${margin.left},0)`)
      .call(d3.axisLeft(y));
}

// ========= Heatmap of Naive Model =========
renderHeatmap(heatmapNaive, "#heatmapnaive");

// ======== Interactive Subsampling Grid =========
const subsamplingVis = d3.select("#subsampling")
  .append("svg")
  .attr("width", width + legendWidthAllowance)
  .attr("height", height)
  .attr("viewBox", `0 0 ${width + legendWidthAllowance} ${height}`);

renderBaseVisualization(subsamplingVis, false);

// ========= Grid Interactivity =========
d3.select("#subsampling-grid")
  .style("margin-left", "50px")
  .style("display", "flex");
let gridSize;
function changeDisplayedDataSubsampleGrid() {
  gridSize = d3.select("#subsampling-grid #subsampling-slider").property("value");
  const selectedGrid = subsampledPoints.by_grid[gridSize];

  subsamplingVisCurrentPoints = {
    detections: selectedGrid.detections.map(([pointX, pointY], i) => ({
      x: pointX,
      y: pointY,
      checklist_id: `detection-${i}`,
    })),
    non_detections: selectedGrid.non_detections.map(([pointX, pointY], i) => ({
      x: pointX,
      y: pointY,
      checklist_id: `nondetection-${i}`,
    })),
  };

  d3.select("#subsampling-grid #subsampling-label")
    .text(`Subsampling grid size: ${gridSize} units`);

  renderSubsamplingGrid(gridSize);
  renderSubsampledPoints();
}

let subsamplingVisCurrentPoints;

function renderSubsamplingGrid(selectedGridSize) {
  const gridSizeValue = Number(selectedGridSize);
  if (!Number.isFinite(gridSizeValue) || gridSizeValue <= 0) return;

  const positions = d3.range(0, 601, gridSizeValue);
  if (positions.at(-1) !== 600) positions.push(600);

  let gridGroup = subsamplingVis.selectAll("g.subsampling-grid-lines")
    .data([null])
    .join("g")
      .attr("class", "subsampling-grid-lines")
      .attr("pointer-events", "none");

  gridGroup.selectAll("line.vertical-grid-line")
    .data(positions, d => `x-${d}`)
    .join("line")
      .attr("class", "vertical-grid-line")
      .attr("x1", d => x(d))
      .attr("x2", d => x(d))
      .attr("y1", y(0))
      .attr("y2", y(600))
      .attr("stroke", "#000")
      .attr("stroke-width", 0.5)
      .attr("opacity", 0.35);

  gridGroup.selectAll("line.horizontal-grid-line")
    .data(positions, d => `y-${d}`)
    .join("line")
      .attr("class", "horizontal-grid-line")
      .attr("x1", x(0))
      .attr("x2", x(600))
      .attr("y1", d => y(d))
      .attr("y2", d => y(d))
      .attr("stroke", "#000")
      .attr("stroke-width", 0.5)
      .attr("opacity", 0.35);
}

function renderSubsampledPoints() {
  const detections = subsamplingVisCurrentPoints.detections;
  const nonDetections = subsamplingVisCurrentPoints.non_detections;

  subsamplingVis.selectAll("rect.checklist-detection")
    .data(detections, d => d.checklist_id)
    .join("rect")
      .attr("class", "checklist-detection")
      .attr("x", d => x(d.x) - 2.5)
      .attr("y", d => y(d.y) - 2.5)
      .attr("width", 5)
      .attr("height", 5)
      .attr("fill", CHECKLIST_POSITIVE)
      .attr("opacity", 1.0);

  const triangle = d3.symbol()
    .type(d3.symbolTriangle)
    .size(45);

  subsamplingVis.selectAll("path.checklist-nondetection")
    .data(nonDetections, d => d.checklist_id)
    .join("path")
      .attr("class", "checklist-nondetection")
      .attr("d", triangle)
      .attr("transform", d => `translate(${x(d.x)},${y(d.y)})`)
      .attr("fill", CHECKLIST_NEGATIVE)
      .attr("opacity", 1.0);
}
changeDisplayedDataSubsampleGrid();
d3.select("#subsampling-grid #subsampling-slider").on("input", changeDisplayedDataSubsampleGrid);

// ========= Heatmap of Subsampled Model =========
renderHeatmap(null, "#heatmapsubsampled");
d3.select("#subsample-button")
  .on("click", async () => {
  const processing = d3.select("#subsample-processing");

  processing.classed("visible", true);

  try {
    // Give the browser one or two frames to display the spinner before computation.
    await new Promise(resolve => requestAnimationFrame(() => {
      requestAnimationFrame(resolve);
    }));

    const subsampledModel = modelCache.by_grid[gridSize.toString()];
    const logisticProbability = (intercept, coefficient, wetland) =>
      1 / (1 + Math.exp(-(intercept + coefficient * wetland)));

    const subsampledHeatmap = {
      cell_size: modelCache.heatmap.cell_size,
      values: modelCache.heatmap.wetland.map(row =>
        row.map(wetland => logisticProbability(
          subsampledModel.intercept,
          subsampledModel.coef_wetland,
          wetland
        ))
      ),
    };

    renderHeatmap(subsampledHeatmap, "#heatmapsubsampled");
  } catch (error) {
    console.error("Could not load subsampled model cache:", error);
  } finally {
    processing.classed("visible", false);
  }
});

// General styling for .visualizations-container lives in index.html (CSS),
// so it can adapt to screen size with media queries.

// ========= Interactive visualization for year-to-year ratios =========
const ratioLegendAllowance = 380;
const ratio_vis = d3.select("#ratio-trend")
  .append("svg")
  .attr("width", width + ratioLegendAllowance)
  .attr("height", height)
  .attr("viewBox", `0 0 ${width + ratioLegendAllowance} ${height}`);

const ratio_years = [2010, 2011, 2012, 2013, 2014, 2015, 2016, 2017, 2018, 2019];

let ratio_trend_x = d3.scalePoint()
  .domain(ratio_years)
  .range([margin.left, width - margin.right])
  .padding(0.5);

let ratio_trend_y = d3.scaleLog()
  .domain([0.6, 6])
  .range([height - margin.bottom, margin.top]);

ratio_vis.append("g")
  .attr("transform", `translate(0,${height - margin.bottom})`)
  .call(d3.axisBottom(ratio_trend_x).tickFormat(d3.format("d")));

ratio_vis.append("g")
  .attr("transform", `translate(${margin.left},0)`)
  .call(d3.axisLeft(ratio_trend_y)
    .tickValues([0.7, 0.8, 0.9, 1, 2, 3, 4, 5, 6])
    .tickFormat(d3.format("~g")));

// x-axis label, centered under the plot area
ratio_vis.append("text")
  .attr("class", "axis-label")
  .attr("x", (margin.left + width - margin.right) / 2)
  .attr("y", height - 5)
  .attr("text-anchor", "middle")
  .text("Year");

// y-axis label, rotated and centered along the plot area
ratio_vis.append("text")
  .attr("class", "axis-label")
  .attr("transform", "rotate(-90)")
  .attr("x", -(margin.top + height - margin.bottom) / 2)
  .attr("y", 12)
  .attr("text-anchor", "middle")
  .text("Ratio compared to 2010");

// ========= Ratio trend lines, toggled by checkboxes =========
const crowTrend = await d3.json("data/crow_trend.json");

// Each checkbox value -> the field in crow_trend.json it plots, and its color.
// lo/hi name the confidence-interval fields (raw counts has none).
const RATIO_SERIES = [
  { value: "raw-detections", field: "raw_detections_index", color: "#e41a1c", label: "Total crows counted" },
  { value: "divided-by-checklists", field: "raw_rate_index", lo: "raw_rate_lo", hi: "raw_rate_hi", color: "#377eb8", label: "Per checklist, no correction" },
  { value: "divided-by-checklists-and-subsampled", field: "model_index", lo: "model_lo", hi: "model_hi", color: "#4daf4a", label: "Per checklist, subsampled" },
  { value: "bbs", field: "BBS", lo: "BBS_lo", hi: "BBS_hi", color: "#984ea3", label: "BBS relative abundance" },
];

const CI_OPACITY = 0.2;
const showCI = () => d3.select("#show-ci").property("checked");

const ratioArea = d3.area()
  .x(d => ratio_trend_x(d.year))
  .y0(d => ratio_trend_y(d.lo))
  .y1(d => ratio_trend_y(d.hi));

const ratioLine = d3.line()
  .x(d => ratio_trend_x(d.year))
  .y(d => ratio_trend_y(d.value));

ratio_vis.append("line")
  .attr("class", "ratio-baseline")
  .attr("x1", margin.left)
  .attr("x2", width - margin.right)
  .attr("y1", ratio_trend_y(1))
  .attr("y2", ratio_trend_y(1))
  .attr("stroke", "gray")
  .attr("stroke-width", 1.5)
  .attr("stroke-dasharray", "4,4");

// Bands go in their own layer underneath every line, so no band covers a line.
const ratioBandLayer = ratio_vis.append("g").attr("class", "ratio-bands");
const ratioLayer = ratio_vis.append("g").attr("class", "ratio-lines");

// Tooltip for the ratio-trend points, positioned relative to the container.
const ratioContainer = d3.select("#ratio-trend").style("position", "relative");
const ratioTooltip = ratioContainer.append("div")
  .attr("class", "ratio-tooltip")
  .style("position", "absolute")
  .style("visibility", "hidden")
  .style("pointer-events", "none")
  .style("background", "white")
  .style("border", "1px solid #333")
  .style("border-radius", "3px")
  .style("padding", "6px")
  .style("font-size", "12px");

function renderRatioTrend() {
  const shown = RATIO_SERIES
    .filter(s => d3.select(`#ratio-choices input[value=${s.value}]`).property("checked"))
    .map(s => ({
      ...s,
      points: crowTrend.map(d => ({
        year: d.year,
        value: d[s.field],
        lo: s.lo ? d[s.lo] : null,
        hi: s.hi ? d[s.hi] : null,
      })),
    }));

  ratioBandLayer.selectAll("path.ci-band")
    .data(showCI() ? shown.filter(s => s.lo) : [], s => s.value)
    .join("path")
    .attr("class", "ci-band")
    .attr("fill", s => s.color)
    .attr("fill-opacity", CI_OPACITY)
    .attr("stroke", "none")
    .attr("d", s => ratioArea(s.points));

  const groups = ratioLayer.selectAll("g.ratio-series")
    .data(shown, s => s.value)
    .join("g")
    .attr("class", "ratio-series");

  groups.selectAll("path")
    .data(s => [s])
    .join("path")
    .attr("fill", "none")
    .attr("stroke", s => s.color)
    .attr("stroke-width", 2)
    .attr("d", s => ratioLine(s.points));

  groups.selectAll("circle")
    .data(s => s.points.map(p => ({ ...p, color: s.color, label: s.label })))
    .join("circle")
    .attr("cx", d => ratio_trend_x(d.year))
    .attr("cy", d => ratio_trend_y(d.value))
    .attr("r", 4)
    .attr("fill", d => d.color)
    .style("cursor", "pointer")
    .on("mouseover", function () {
      d3.select(this).attr("r", 6);
      ratioTooltip.style("visibility", "visible");
    })
    .on("mousemove", function (event, d) {
      const [mx, my] = d3.pointer(event, ratioContainer.node());
      const ci = showCI() && d.lo != null
        ? `<br>CI: ${d.lo.toFixed(2)} – ${d.hi.toFixed(2)}`
        : "";
      ratioTooltip
        .html(`<strong>${d.label}</strong><br>${d.year}: ${d.value.toFixed(2)}${ci}`)
        .style("left", `${mx + 10}px`)
        .style("top", `${my - 30}px`);
    })
    .on("mouseout", function () {
      d3.select(this).attr("r", 4);
      ratioTooltip.style("visibility", "hidden");
    });

  renderRatioLegend();
}

// Legend in the space reserved to the right of the plot. All three series are
// always listed; the ones that are currently unchecked are faded out.
function renderRatioLegend() {
  const rowHeight = 30;
  const swatchWidth = 36;

  const legend = ratio_vis.selectAll("g.legend")
    .data([null])
    .join("g")
      .attr("class", "legend")
      .attr("transform", `translate(${width + 10},${margin.top + 10})`);

  const rows = legend.selectAll("g.legend-row")
    .data(RATIO_SERIES, s => s.value)
    .join("g")
      .attr("class", "legend-row")
      .attr("transform", (s, i) => `translate(0,${i * rowHeight})`)
      .attr("opacity", s =>
        d3.select(`#ratio-choices input[value=${s.value}]`).property("checked") ? 1 : 0.3
      );

  // Shaded swatch behind the line, matching the band, when CIs are on.
  const bandHeight = 14;
  rows.selectAll("rect.ci-swatch")
    .data(s => (showCI() && s.lo ? [s] : []))
    .join("rect")
      .attr("class", "ci-swatch")
      .attr("x", 0)
      .attr("y", -bandHeight / 2)
      .attr("width", swatchWidth)
      .attr("height", bandHeight)
      .attr("fill", s => s.color)
      .attr("fill-opacity", CI_OPACITY);

  rows.selectAll("line")
    .data(s => [s])
    .join("line")
      .attr("x1", 0)
      .attr("x2", swatchWidth)
      .attr("y1", 0)
      .attr("y2", 0)
      .attr("stroke", s => s.color)
      .attr("stroke-width", 3);

  rows.selectAll("circle")
    .data(s => [s])
    .join("circle")
      .attr("cx", swatchWidth / 2)
      .attr("cy", 0)
      .attr("r", 6)
      .attr("fill", s => s.color);

  rows.selectAll("text")
    .data(s => [s])
    .join("text")
      .attr("x", swatchWidth + 12)
      .attr("y", 0)
      .attr("dy", "0.35em")
      .attr("font-size", 18)
      .text(s => s.label);

  // Key row explaining the shading; always listed, faded while CIs are off.
  const ciKey = legend.selectAll("g.ci-key")
    .data([null])
    .join("g")
      .attr("class", "ci-key")
      .attr("transform", `translate(0,${RATIO_SERIES.length * rowHeight})`)
      .attr("opacity", showCI() ? 1 : 0.3);

  ciKey.selectAll("rect")
    .data([null])
    .join("rect")
      .attr("x", 0)
      .attr("y", -bandHeight / 2)
      .attr("width", swatchWidth)
      .attr("height", bandHeight)
      .attr("fill", "gray")
      .attr("fill-opacity", CI_OPACITY + 0.1);

  ciKey.selectAll("text")
    .data([null])
    .join("text")
      .attr("x", swatchWidth + 12)
      .attr("y", 0)
      .attr("dy", "0.35em")
      .attr("font-size", 18)
      .text("Model 80% Confidence interval");
}

d3.select("#ratio-choices")
  .style("margin-left", "50px")
  .on("change", renderRatioTrend);
d3.selectAll("#ratio-choices .checkbox")
  .style("margin-right", "20px");

renderRatioTrend();

// ======== Raw Counts Bar Chart =========
const rawCountsChart = d3.select("#raw-counts")
  .append("svg")
  .attr("width", width)
  .attr("height", height)
  .attr("viewBox", `0 0 ${width} ${height}`);

const rawCountsX = d3.scaleBand()
  .domain(crowTrend.map(d => d.year))
  .range([margin.left, width - margin.right])
  .padding(0.2);

const rawCountsY = d3.scaleLinear()
  .domain([0, d3.max(crowTrend, d => d.raw_count)])
  .nice()
  .range([height - margin.bottom, margin.top]);

rawCountsChart.append("g")
  .attr("transform", `translate(0,${height - margin.bottom})`)
  .call(d3.axisBottom(rawCountsX).tickFormat(d3.format("d")));

// "~s" keeps tick labels short (e.g. 250k) so they fit in the left margin.
rawCountsChart.append("g")
  .attr("transform", `translate(${margin.left},0)`)
  .call(d3.axisLeft(rawCountsY).tickFormat(d3.format("~s")));

rawCountsChart.append("g")
  .selectAll("rect")
  .data(crowTrend)
  .join("rect")
  .attr("x", d => rawCountsX(d.year))
  .attr("y", d => rawCountsY(d.raw_count))
  .attr("width", rawCountsX.bandwidth())
  .attr("height", d => rawCountsY(0) - rawCountsY(d.raw_count))
  .attr("fill", "steelblue")
  .append("title")
  .text(d => `${d.year}: ${d3.format(",")(d.raw_count)} crows`);

// x-axis label, centered under the plot area
rawCountsChart.append("text")
  .attr("class", "axis-label")
  .attr("x", (margin.left + width - margin.right) / 2)
  .attr("y", height - 5)
  .attr("text-anchor", "middle")
  .text("Year");

// y-axis label, rotated and centered along the plot area
rawCountsChart.append("text")
  .attr("class", "axis-label")
  .attr("transform", "rotate(-90)")
  .attr("x", -(margin.top + height - margin.bottom) / 2)
  .attr("y", 12)
  .attr("text-anchor", "middle")
  .text("Raw Number of Crows Counted In Ebird Checklists");
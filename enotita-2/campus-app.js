const nodeLetters = ["Α", "Β", "Γ", "Δ", "Ε", "Ζ", "Η", "Θ", "Ι", "Κ", "Λ", "Μ", "Ν", "Ξ", "Ο", "Π", "Ρ", "Σ", "Τ", "Υ", "Φ", "Χ", "Ψ", "Ω"];
const nodeTolerance = 0.5;

function distance(first, second) {
  return Math.hypot(second[0] - first[0], second[1] - first[1]);
}

function roadLength(points) {
  return points.slice(1).reduce((total, point, index) => total + distance(points[index], point), 0);
}

function buildGraph() {
  const nodes = [];
  const edges = [];

  function getOrCreateNode(coordinate) {
    let node = nodes.find((candidate) => distance(candidate.coordinate, coordinate) < nodeTolerance);
    if (!node) {
      node = { coordinate, neighbors: [] };
      nodes.push(node);
    }
    return node;
  }

  dromoi.forEach((road) => {
    const start = getOrCreateNode(road.simeia[0]);
    const end = getOrCreateNode(road.simeia[road.simeia.length - 1]);
    const edge = {
      ...road,
      start,
      end,
      length: roadLength(road.simeia),
    };

    edges.push(edge);
    start.neighbors.push({ node: end, edge, reversed: false });
    if (!road.monodromos) {
      end.neighbors.push({ node: start, edge, reversed: true });
    }
  });

  nodes.sort((first, second) =>
    second.coordinate[1] - first.coordinate[1] ||
    first.coordinate[0] - second.coordinate[0]
  );
  nodes.forEach((node, index) => {
    node.letter = nodeLetters[index];
  });

  return { nodes, edges };
}

const { nodes, edges } = buildGraph();
let coffeeStartNode = null;
let coffeeStopNodes = new Set();
let coffeeRuns = new Map();
let allOrdersTour = null;
let nearestTour = null;
let twoOptTour = null;

function formatNumber(number, decimals = 2) {
  return number.toLocaleString("el-GR", {
    minimumFractionDigits: 0,
    maximumFractionDigits: decimals,
  });
}

function formatOneDecimal(number) {
  return number.toLocaleString("el-GR", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
}

function addTableRow(tableBody, values) {
  const row = document.createElement("tr");
  values.forEach((value) => {
    const cell = document.createElement("td");
    cell.textContent = value;
    row.append(cell);
  });
  tableBody.append(row);
}

const fromSelect = document.getElementById("from-node");
const toSelect = document.getElementById("to-node");

nodes.forEach((node) => {
  [fromSelect, toSelect].forEach((select) => {
    const option = document.createElement("option");
    option.value = node.letter;
    option.textContent = node.letter;
    select.append(option);
  });
});

nodes.forEach((node) => {
  addTableRow(document.getElementById("nodes-table"), [
    node.letter,
    formatNumber(node.coordinate[0]),
    formatNumber(node.coordinate[1]),
    String(node.neighbors.length),
  ]);
});

edges.forEach((edge) => {
  addTableRow(document.getElementById("edges-table"), [
    edge.kodikos,
    edge.odos,
    edge.start.letter,
    edge.end.letter,
    formatNumber(edge.length, 1),
    edge.monodromos ? "Ναι" : "Όχι",
  ]);
});

function runDijkstra(startNode, targetNode = null) {
  const distances = new Map(nodes.map((node) => [node, Infinity]));
  const previous = new Map();
  const pending = new Set(nodes);
  distances.set(startNode, 0);

  while (pending.size) {
    let current = null;
    for (const candidate of pending) {
      if (current === null || distances.get(candidate) < distances.get(current)) {
        current = candidate;
      }
    }

    if (current === null || distances.get(current) === Infinity) break;
    pending.delete(current);
    if (current === targetNode) break;

    current.neighbors.forEach((neighbor) => {
      if (!pending.has(neighbor.node)) return;
      const alternative = distances.get(current) + neighbor.edge.length;
      if (alternative < distances.get(neighbor.node)) {
        distances.set(neighbor.node, alternative);
        previous.set(neighbor.node, {
          node: current,
          edge: neighbor.edge,
          reversed: neighbor.reversed,
        });
      }
    });
  }

  return { distances, previous };
}

function reconstructSteps(paths, startNode, targetNode) {
  if (paths.distances.get(targetNode) === Infinity) return [];

  const steps = [];
  let current = targetNode;
  while (current !== startNode) {
    const predecessor = paths.previous.get(current);
    if (!predecessor) return [];
    steps.unshift({
      from: predecessor.node,
      to: current,
      edge: predecessor.edge,
      reversed: predecessor.reversed,
    });
    current = predecessor.node;
  }
  return steps;
}

function findRoute(startNode, targetNode) {
  const paths = runDijkstra(startNode, targetNode);
  if (paths.distances.get(targetNode) === Infinity) {
    return { distance: Infinity, steps: [] };
  }
  return { distance: paths.distances.get(targetNode), steps: reconstructSteps(paths, startNode, targetNode) };
}

const campusDistances = new Map(
  nodes.map((fromNode) => [
    fromNode,
    runDijkstra(fromNode).distances,
  ])
);

function calculateCafeScore(distances, divisor = distances.size) {
  let total = 0;
  let worstDistance = -Infinity;
  let worstNode = null;
  distances.forEach((value, node) => {
    total += value;
    if (value > worstDistance) {
      worstDistance = value;
      worstNode = node;
    }
  });
  return {
    average: total / divisor,
    worstDistance,
    worstNode,
  };
}

function cafeDistanceTo(fromNode, cafeNode) {
  return campusDistances.get(fromNode).get(cafeNode);
}

function singleCafeScores() {
  return nodes.map((cafeNode) => {
    const distances = new Map(
      nodes
        .filter((node) => node !== cafeNode)
        .map((node) => [node, cafeDistanceTo(node, cafeNode)])
    );
    return { cafeNode, ...calculateCafeScore(distances) };
  }).sort((first, second) => first.average - second.average);
}

function secondCafeScores() {
  const existingCafe = nodes.find((node) => node.letter === "Μ");
  return nodes
    .filter((node) => node !== existingCafe)
    .map((secondCafe) => {
      const distances = new Map(nodes.map((node) => [
        node,
        Math.min(cafeDistanceTo(node, existingCafe), cafeDistanceTo(node, secondCafe)),
      ]));
      return { cafeNode: secondCafe, ...calculateCafeScore(distances, 11) };
    })
    .sort((first, second) => first.average - second.average);
}

function fillCafeTable(tableBody, scores) {
  tableBody.replaceChildren();
  scores.forEach(({ cafeNode, average, worstDistance, worstNode }) => {
    addTableRow(tableBody, [
      cafeNode.letter,
      formatOneDecimal(average),
      formatOneDecimal(worstDistance),
      worstNode.letter,
    ]);
  });
}

const cafeMapSource = new ol.source.Vector();
const cafeMapLayer = new ol.layer.Vector({
  source: cafeMapSource,
  style: (feature) => {
    const node = feature.get("node");
    const highlightColor = feature.get("highlightColor");
    if (highlightColor) {
      return [new ol.style.Style({
        image: new ol.style.Circle({
          radius: 16,
          fill: new ol.style.Fill({ color: highlightColor }),
          stroke: new ol.style.Stroke({ color: "#fff", width: 3 }),
        }),
        text: new ol.style.Text({
          text: node.letter,
          font: "700 14px system-ui, sans-serif",
          fill: new ol.style.Fill({ color: "#fff" }),
          textAlign: "center",
          textBaseline: "middle",
        }),
      })];
    }
    const colors = feature.get("colors");
    return colors.map((color, index) => {
      const isCenter = index === colors.length - 1;
      return new ol.style.Style({
        image: new ol.style.Circle({
          radius: 9 + (colors.length - index - 1) * 4,
          fill: new ol.style.Fill({ color: isCenter ? color : "#fff" }),
          stroke: new ol.style.Stroke({ color: isCenter ? "#fff" : color, width: 3 }),
        }),
        text: isCenter ? new ol.style.Text({
          text: node.letter,
          font: "700 12px system-ui, sans-serif",
          fill: new ol.style.Fill({ color: "#fff" }),
          textAlign: "center",
          textBaseline: "middle",
        }) : undefined,
      });
    });
  },
});

function showCafeNodes(colorsByNode, highlightsByNode = new Map()) {
  cafeMapSource.clear();
  colorsByNode.forEach((colors, node) => {
    cafeMapSource.addFeature(new ol.Feature({
      geometry: new ol.geom.Point(node.coordinate),
      node,
      colors: Array.isArray(colors) ? colors : [colors],
      highlightColor: highlightsByNode.get(node),
    }));
  });
}

function boundsFor(coordinates) {
  return coordinates.reduce((extent, coordinate) => [
    Math.min(extent[0], coordinate[0]),
    Math.min(extent[1], coordinate[1]),
    Math.max(extent[2], coordinate[0]),
    Math.max(extent[3], coordinate[1]),
  ], [Infinity, Infinity, -Infinity, -Infinity]);
}

const allCoordinates = [
  ...dromoi.flatMap((road) => road.simeia),
  ...ktiria.flatMap((building) => building.perigramma),
];
const dataBounds = boundsFor(allCoordinates);
const mapExtent = [
  dataBounds[0] - 35,
  dataBounds[1] - 35,
  dataBounds[2] + 35,
  dataBounds[3] + 35,
];
const projection = new ol.proj.Projection({
  code: "CAMPUS:LOCAL",
  units: "m",
  extent: mapExtent,
});

const buildingFeatures = ktiria.map((building) => new ol.Feature({
  geometry: new ol.geom.Polygon([building.perigramma]),
  name: building.onoma,
}));
const roadFeatures = edges.map((edge) => new ol.Feature({
  geometry: new ol.geom.LineString(edge.simeia),
  edge,
}));
const nodeFeatures = nodes.map((node) => new ol.Feature({
  geometry: new ol.geom.Point(node.coordinate),
  node,
}));
const arrowFeatures = edges.filter((edge) => edge.monodromos).map((edge) => {
  const pointAndDirection = pointAlongLine(edge.simeia, edge.length * 0.55);
  return new ol.Feature({
    geometry: new ol.geom.Point(pointAndDirection.point),
    rotation: Math.atan2(-pointAndDirection.direction[1], pointAndDirection.direction[0]) + Math.PI / 2,
  });
});

function pointAlongLine(points, targetDistance) {
  let traversed = 0;
  for (let index = 1; index < points.length; index += 1) {
    const segmentLength = distance(points[index - 1], points[index]);
    if (traversed + segmentLength >= targetDistance) {
      const ratio = (targetDistance - traversed) / segmentLength;
      return {
        point: [
          points[index - 1][0] + (points[index][0] - points[index - 1][0]) * ratio,
          points[index - 1][1] + (points[index][1] - points[index - 1][1]) * ratio,
        ],
        direction: [points[index][0] - points[index - 1][0], points[index][1] - points[index - 1][1]],
      };
    }
    traversed += segmentLength;
  }
  const last = points[points.length - 1];
  return { point: last, direction: [1, 0] };
}

function midpointAlongLine(points) {
  return pointAlongLine(points, roadLength(points) / 2).point;
}

const buildingLayer = new ol.layer.Vector({
  source: new ol.source.Vector({ features: buildingFeatures }),
  style: (feature) => new ol.style.Style({
    fill: new ol.style.Fill({ color: "rgba(133, 163, 196, 0.42)" }),
    stroke: new ol.style.Stroke({ color: "#7d96b2", width: 1.5 }),
    text: new ol.style.Text({
      text: feature.get("name"),
      font: "600 12px system-ui, sans-serif",
      fill: new ol.style.Fill({ color: "#34445a" }),
      stroke: new ol.style.Stroke({ color: "#fff", width: 3 }),
      overflow: true,
    }),
  }),
});

const roadLayer = new ol.layer.Vector({
  source: new ol.source.Vector({ features: roadFeatures }),
  style: (feature) => {
    const edge = feature.get("edge");
    const color = edge.monodromos ? "#d97706" : "#52677f";
    return new ol.style.Style({
      stroke: new ol.style.Stroke({ color, width: 3 }),
      text: new ol.style.Text({
        text: `${edge.odos}, ${formatNumber(edge.length, 1)} m`,
        placement: "point",
        fill: new ol.style.Fill({ color: edge.monodromos ? "#9a4f00" : "#34445a" }),
        stroke: new ol.style.Stroke({ color: "#fff", width: 3 }),
        font: "11px system-ui, sans-serif",
        overflow: true,
      }),
    });
  },
});

const arrowLayer = new ol.layer.Vector({
  source: new ol.source.Vector({ features: arrowFeatures }),
  style: (feature) => new ol.style.Style({
    image: new ol.style.RegularShape({
      points: 3,
      radius: 8,
      rotation: feature.get("rotation"),
      fill: new ol.style.Fill({ color: "#b45309" }),
      stroke: new ol.style.Stroke({ color: "#fff", width: 1 }),
    }),
  }),
});

const allOrdersSource = new ol.source.Vector();
const nearestSource = new ol.source.Vector();
const twoOptSource = new ol.source.Vector();
const allOrdersLayer = new ol.layer.Vector({
  source: allOrdersSource,
  style: new ol.style.Style({
    stroke: new ol.style.Stroke({ color: "#16a34a", width: 7 }),
  }),
});
const nearestLayer = new ol.layer.Vector({
  source: nearestSource,
  style: new ol.style.Style({
    stroke: new ol.style.Stroke({ color: "#f97316", width: 5, lineDash: [8, 6] }),
  }),
});
const twoOptLayer = new ol.layer.Vector({
  source: twoOptSource,
  style: new ol.style.Style({
    stroke: new ol.style.Stroke({ color: "#9333ea", width: 8 }),
  }),
});

const nodeLayer = new ol.layer.Vector({
  source: new ol.source.Vector({ features: nodeFeatures }),
  style: (feature) => {
    const node = feature.get("node");
    const isStart = node === coffeeStartNode;
    const isStop = coffeeStopNodes.has(node);
    const fillColor = isStart ? "#2563eb" : isStop ? "#16a34a" : "#fff";
    const textColor = isStart || isStop ? "#fff" : "#153e9c";
    return new ol.style.Style({
      image: new ol.style.Circle({
        radius: 10,
        fill: new ol.style.Fill({ color: fillColor }),
        stroke: new ol.style.Stroke({ color: isStart ? "#1e3a8a" : isStop ? "#166534" : "#1d4ed8", width: 2.5 }),
      }),
      text: new ol.style.Text({
        text: node.letter,
        font: "700 12px system-ui, sans-serif",
        fill: new ol.style.Fill({ color: textColor }),
        textAlign: "center",
        textBaseline: "middle",
      }),
    });
  },
});

const routeSource = new ol.source.Vector();
const routeLayer = new ol.layer.Vector({
  source: routeSource,
  style: new ol.style.Style({
    stroke: new ol.style.Stroke({ color: "#db2777", width: 7 }),
  }),
});

const map = new ol.Map({
  target: "map",
  layers: [buildingLayer, roadLayer, arrowLayer, allOrdersLayer, nearestLayer, twoOptLayer, nodeLayer, routeLayer, cafeMapLayer],
  view: new ol.View({
    projection,
    center: ol.extent.getCenter(mapExtent),
    zoom: 1,
  }),
});
map.updateSize();
map.getView().fit(mapExtent, {
  padding: [35, 35, 35, 35],
  size: map.getSize(),
  maxZoom: 6,
});

function updateRoute() {
  const startNode = nodes.find((node) => node.letter === fromSelect.value);
  const targetNode = nodes.find((node) => node.letter === toSelect.value);
  const route = findRoute(startNode, targetNode);
  routeSource.clear();

  const result = document.getElementById("route-result");
  if (route.distance === Infinity) {
    result.textContent = `Διαδρομή: ${startNode.letter} → ${targetNode.letter} — δεν υπάρχει διαδρομή`;
    return;
  }

  route.steps.forEach((step) => {
    const coordinates = step.reversed ? [...step.edge.simeia].reverse() : step.edge.simeia;
    routeSource.addFeature(new ol.Feature({
      geometry: new ol.geom.LineString(coordinates),
    }));
  });

  const letters = [startNode.letter, ...route.steps.map((step) => step.to.letter)];
  result.textContent = `Διαδρομή: ${letters.join(" → ")} · Συνολικό μήκος: ${formatNumber(route.distance, 1)} m`;
}

fromSelect.addEventListener("change", updateRoute);
toSelect.addEventListener("change", updateRoute);
updateRoute();

document.getElementById("find-cafe").addEventListener("click", () => {
  document.getElementById("second-cafe-message").textContent = "";
  const scores = singleCafeScores();
  fillCafeTable(document.getElementById("cafe-locations"), scores);

  const bestAverage = scores[0].cafeNode;
  const bestWorst = scores.reduce((best, score) =>
    score.worstDistance < best.worstDistance ? score : best
  ).cafeNode;
  const colors = new Map();
  colors.set(bestAverage, ["#16a34a"]);
  colors.set(bestWorst, [...(colors.get(bestWorst) || []), "#9333ea"]);
  const currentCafe = nodes.find((node) => node.letter === "Μ");
  colors.set(currentCafe, [...(colors.get(currentCafe) || []), "#f97316"]);
  showCafeNodes(colors);
});

document.getElementById("find-second-cafe").addEventListener("click", () => {
  const scores = secondCafeScores();
  fillCafeTable(document.getElementById("second-cafe-locations"), scores);

  const existingCafe = nodes.find((node) => node.letter === "Μ");
  const secondCafe = scores[0].cafeNode;
  document.getElementById("second-cafe-message").textContent =
    `Προτεινόμενη θέση για το νέο κυλικείο: κόμβος ${secondCafe.letter}.`;
  const assignedCafes = new Map();
  nodes.forEach((node) => {
    assignedCafes.set(
      node,
      cafeDistanceTo(node, existingCafe) <= cafeDistanceTo(node, secondCafe)
        ? "#f97316"
        : "#9333ea"
    );
  });
  showCafeNodes(assignedCafes, new Map([
    [existingCafe, "#dc2626"],
    [secondCafe, "#16a34a"],
  ]));
});

const coffeeStartSelect = document.getElementById("coffee-start");
const coffeeStopOptions = document.getElementById("coffee-stop-options");
const coffeeSummary = document.getElementById("coffee-summary");
const coffeeMessage = document.getElementById("coffee-message");
const allOrdersRow = document.getElementById("all-orders-row");
const nearestRow = document.getElementById("nearest-row");
const twoOptRow = document.getElementById("two-opt-row");
const twoOptMessage = document.getElementById("two-opt-message");
const twoOptSteps = document.getElementById("two-opt-steps");
const distanceTable = document.getElementById("coffee-distance-table");
const stopCheckboxes = [];

nodes.forEach((node) => {
  const startOption = document.createElement("option");
  startOption.value = node.letter;
  startOption.textContent = node.letter;
  coffeeStartSelect.append(startOption);

  const checkbox = document.createElement("input");
  checkbox.type = "checkbox";
  checkbox.value = node.letter;
  checkbox.id = `coffee-stop-${node.letter}`;
  checkbox.checked = ["Θ", "Α", "Λ"].includes(node.letter);
  checkbox.addEventListener("change", updateCoffeeSelection);

  const label = document.createElement("label");
  label.htmlFor = checkbox.id;
  label.append(checkbox, document.createTextNode(node.letter));
  coffeeStopOptions.append(label);
  stopCheckboxes.push(checkbox);
});

coffeeStartSelect.value = nodes.some((node) => node.letter === "Μ") ? "Μ" : nodes[0].letter;

function factorial(number) {
  let result = 1;
  for (let value = 2; value <= number; value += 1) result *= value;
  return result;
}

function updateTourRow(row, label, order, length, tried, elapsed) {
  const cells = [label, order, length, tried, elapsed].map((value) => {
    const cell = document.createElement("td");
    cell.textContent = value;
    return cell;
  });
  row.replaceChildren(...cells);
}

function updateDistanceTable(points) {
  const head = document.createElement("thead");
  const headingRow = document.createElement("tr");
  const corner = document.createElement("th");
  corner.textContent = "Από / Προς";
  headingRow.append(corner);
  points.forEach((node) => {
    const heading = document.createElement("th");
    heading.textContent = node.letter;
    heading.scope = "col";
    headingRow.append(heading);
  });
  head.append(headingRow);

  const body = document.createElement("tbody");
  points.forEach((fromNode) => {
    const row = document.createElement("tr");
    const heading = document.createElement("th");
    heading.textContent = fromNode.letter;
    heading.scope = "row";
    row.append(heading);
    const paths = coffeeRuns.get(fromNode);
    points.forEach((toNode) => {
      const cell = document.createElement("td");
      const value = paths.distances.get(toNode);
      cell.textContent = Number.isFinite(value) ? formatNumber(value, 1) : "∞";
      row.append(cell);
    });
    body.append(row);
  });

  distanceTable.replaceChildren(head, body);
}

function updateCoffeeComparison() {
  const comparison = document.getElementById("coffee-comparison");
  if (!allOrdersTour || !nearestTour) {
    comparison.textContent = "Εκτέλεσε και τις δύο μεθόδους για να συγκρίνεις τους γύρους.";
    return;
  }

  const difference = nearestTour.distance - allOrdersTour.distance;
  const percentage = allOrdersTour.distance === 0
    ? 0
    : difference / allOrdersTour.distance * 100;
  comparison.textContent = `Ο γύρος του πλησιέστερου γείτονα είναι ${formatNumber(difference, 1)} m (${formatNumber(percentage, 1)}%) μακρύτερος από τον συντομότερο.`;
}

function updateCoffeeSelection() {
  coffeeStartNode = nodes.find((node) => node.letter === coffeeStartSelect.value);
  stopCheckboxes.forEach((checkbox) => {
    const isStart = checkbox.value === coffeeStartNode.letter;
    checkbox.disabled = isStart;
    if (isStart) checkbox.checked = false;
  });
  coffeeStopNodes = new Set(
    stopCheckboxes
      .filter((checkbox) => checkbox.checked)
      .map((checkbox) => nodes.find((node) => node.letter === checkbox.value))
  );
  const stops = nodes.filter((node) => coffeeStopNodes.has(node));
  const points = [coffeeStartNode, ...stops];
  coffeeRuns = new Map(points.map((node) => [node, runDijkstra(node)]));

  allOrdersTour = null;
  nearestTour = null;
  twoOptTour = null;
  allOrdersSource.clear();
  nearestSource.clear();
  twoOptSource.clear();
  coffeeMessage.textContent = "";
  twoOptMessage.textContent = "";
  twoOptSteps.replaceChildren();
  updateTourRow(allOrdersRow, "Όλες οι σειρές", "—", "—", "—", "—");
  updateTourRow(nearestRow, "Πλησιέστερος γείτονας", "—", "—", "—", "—");
  updateTourRow(twoOptRow, "Διόρθωση (2-opt)", "—", "—", "—", "—");
  updateCoffeeComparison();
  coffeeSummary.textContent = `${stops.length} στάσεις · ${formatNumber(factorial(stops.length), 0)} δυνατές σειρές`;
  updateDistanceTable(points);
  nodeLayer.changed();
}

function drawTour(source, tour) {
  source.clear();
  if (!tour || !Number.isFinite(tour.distance)) return;

  for (let index = 1; index < tour.order.length; index += 1) {
    const fromNode = tour.order[index - 1];
    const toNode = tour.order[index];
    const paths = coffeeRuns.get(fromNode);
    const steps = reconstructSteps(paths, fromNode, toNode);
    steps.forEach((step) => {
      const coordinates = step.reversed ? [...step.edge.simeia].reverse() : step.edge.simeia;
      source.addFeature(new ol.Feature({
        geometry: new ol.geom.LineString(coordinates),
      }));
    });
  }
}

function tourOrderLabel(order) {
  return order.map((node) => node.letter).join(" → ");
}

function runAllOrders() {
  const stops = nodes.filter((node) => coffeeStopNodes.has(node));
  const possibilities = factorial(stops.length);
  if (stops.length > 10) {
    allOrdersTour = null;
    allOrdersSource.clear();
    coffeeMessage.textContent = `Δεν εκτελείται: ${formatNumber(possibilities, 0)} δυνατές σειρές είναι πάρα πολλές.`;
    updateTourRow(allOrdersRow, "Όλες οι σειρές", "Παραλείφθηκε — πάρα πολλές", "—", "0", "—");
    updateCoffeeComparison();
    return;
  }

  const startTime = performance.now();
  let bestOrder = null;
  let bestDistance = Infinity;
  let tested = 0;
  const currentOrder = [];
  const remaining = new Set(stops);

  function tryOrders() {
    if (remaining.size === 0) {
      tested += 1;
      const order = [coffeeStartNode, ...currentOrder, coffeeStartNode];
      let totalDistance = 0;
      for (let index = 1; index < order.length; index += 1) {
        const legDistance = coffeeRuns.get(order[index - 1]).distances.get(order[index]);
        if (legDistance === Infinity) return;
        totalDistance += legDistance;
      }
      if (totalDistance < bestDistance) {
        bestDistance = totalDistance;
        bestOrder = order;
      }
      return;
    }

    for (const stop of stops) {
      if (!remaining.has(stop)) continue;
      remaining.delete(stop);
      currentOrder.push(stop);
      tryOrders();
      currentOrder.pop();
      remaining.add(stop);
    }
  }

  tryOrders();
  const elapsed = performance.now() - startTime;
  allOrdersTour = bestOrder ? { order: bestOrder, distance: bestDistance, elapsed } : null;
  drawTour(allOrdersSource, allOrdersTour);
  updateTourRow(
    allOrdersRow,
    "Όλες οι σειρές",
    allOrdersTour ? tourOrderLabel(allOrdersTour.order) : "Δεν υπάρχει κλειστός γύρος",
    allOrdersTour ? formatNumber(allOrdersTour.distance, 1) : "∞",
    formatNumber(tested, 0),
    `${formatNumber(elapsed, 2)} ms`
  );
  coffeeMessage.textContent = "";
  updateCoffeeComparison();
}

function runNearestNeighbor() {
  const startTime = performance.now();
  const remaining = new Set(coffeeStopNodes);
  const order = [coffeeStartNode];
  let current = coffeeStartNode;
  let totalDistance = 0;
  let possible = true;

  while (remaining.size) {
    let nearest = null;
    let nearestDistance = Infinity;
    remaining.forEach((stop) => {
      const candidateDistance = coffeeRuns.get(current).distances.get(stop);
      if (candidateDistance < nearestDistance) {
        nearest = stop;
        nearestDistance = candidateDistance;
      }
    });
    if (!nearest) {
      possible = false;
      break;
    }
    totalDistance += nearestDistance;
    current = nearest;
    order.push(current);
    remaining.delete(current);
  }

  if (possible) {
    const returnDistance = coffeeRuns.get(current).distances.get(coffeeStartNode);
    if (returnDistance === Infinity) {
      possible = false;
    } else {
      totalDistance += returnDistance;
      order.push(coffeeStartNode);
    }
  }

  const elapsed = performance.now() - startTime;
  nearestTour = possible ? { order, distance: totalDistance, elapsed } : null;
  drawTour(nearestSource, nearestTour);
  updateTourRow(
    nearestRow,
    "Πλησιέστερος γείτονας",
    nearestTour ? tourOrderLabel(nearestTour.order) : "Δεν υπάρχει κλειστός γύρος",
    nearestTour ? formatNumber(nearestTour.distance, 1) : "∞",
    "1 (ευρετική)",
    `${formatNumber(elapsed, 2)} ms`
  );
  updateCoffeeComparison();
}

function addTwoOptStep(values) {
  addTableRow(twoOptSteps, values);
}

function tourDistance(order) {
  let totalDistance = 0;
  for (let index = 1; index < order.length; index += 1) {
    const legDistance = coffeeRuns.get(order[index - 1]).distances.get(order[index]);
    if (!Number.isFinite(legDistance)) return Infinity;
    totalDistance += legDistance;
  }
  return totalDistance;
}

function runTwoOpt() {
  if (!nearestTour) runNearestNeighbor();
  if (!nearestTour) {
    twoOptTour = null;
    twoOptSource.clear();
    twoOptSteps.replaceChildren();
    twoOptMessage.textContent = "Δεν υπάρχει κλειστός γύρος του πλησιέστερου γείτονα για διόρθωση.";
    updateTourRow(twoOptRow, "Διόρθωση (2-opt)", "Δεν υπάρχει κλειστός γύρος", "∞", "0", "—");
    return;
  }

  const startTime = performance.now();
  let currentOrder = [...nearestTour.order];
  let currentDistance = tourDistance(currentOrder);
  let totalTested = 0;
  let round = 0;
  twoOptSteps.replaceChildren();

  while (true) {
    round += 1;
    let testedThisRound = 0;
    let bestOrder = null;
    let bestDistance = currentDistance;
    let removedPieces = "";

    for (let first = 1; first <= currentOrder.length - 2; first += 1) {
      for (let last = first + 1; last <= currentOrder.length - 2; last += 1) {
        if (first === 1 && last === currentOrder.length - 2) continue;

        testedThisRound += 1;
        const candidateOrder = [
          ...currentOrder.slice(0, first),
          ...currentOrder.slice(first, last + 1).reverse(),
          ...currentOrder.slice(last + 1),
        ];
        const candidateDistance = tourDistance(candidateOrder);
        if (candidateDistance < bestDistance) {
          bestOrder = candidateOrder;
          bestDistance = candidateDistance;
          removedPieces = `${currentOrder[first - 1].letter} → ${currentOrder[first].letter} και ${currentOrder[last].letter} → ${currentOrder[last + 1].letter}`;
        }
      }
    }

    totalTested += testedThisRound;
    if (!bestOrder) {
      addTwoOptStep([
        formatNumber(round, 0),
        formatNumber(testedThisRound, 0),
        "καμία αλλαγή δεν κερδίζει, τέλος",
        formatOneDecimal(0),
        tourOrderLabel(currentOrder),
        formatOneDecimal(currentDistance),
      ]);
      break;
    }

    const gain = currentDistance - bestDistance;
    currentOrder = bestOrder;
    currentDistance = bestDistance;
    addTwoOptStep([
      formatNumber(round, 0),
      formatNumber(testedThisRound, 0),
      removedPieces,
      formatOneDecimal(gain),
      tourOrderLabel(currentOrder),
      formatOneDecimal(currentDistance),
    ]);
  }

  const elapsed = performance.now() - startTime;
  twoOptTour = { order: currentOrder, distance: currentDistance, elapsed };
  drawTour(twoOptSource, twoOptTour);
  updateTourRow(
    twoOptRow,
    "Διόρθωση (2-opt)",
    tourOrderLabel(twoOptTour.order),
    formatOneDecimal(twoOptTour.distance),
    formatNumber(totalTested, 0),
    `${formatNumber(elapsed, 2)} ms`
  );
  const gain = nearestTour.distance - twoOptTour.distance;
  twoOptMessage.textContent = `Από ${formatOneDecimal(nearestTour.distance)} m σε ${formatOneDecimal(twoOptTour.distance)} m · κέρδος ${formatOneDecimal(gain)} m · ${formatNumber(totalTested, 0)} δοκιμές.`;
}

coffeeStartSelect.addEventListener("change", updateCoffeeSelection);
document.getElementById("all-orders").addEventListener("click", runAllOrders);
document.getElementById("nearest-neighbor").addEventListener("click", runNearestNeighbor);
document.getElementById("two-opt").addEventListener("click", runTwoOpt);
updateCoffeeSelection();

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

function formatNumber(number, decimals = 2) {
  return number.toLocaleString("el-GR", {
    minimumFractionDigits: 0,
    maximumFractionDigits: decimals,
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

function findRoute(startNode, targetNode) {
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

  if (distances.get(targetNode) === Infinity) {
    return { distance: Infinity, steps: [] };
  }

  const steps = [];
  let current = targetNode;
  while (current !== startNode) {
    const predecessor = previous.get(current);
    if (!predecessor) return { distance: Infinity, steps: [] };
    steps.unshift({
      from: predecessor.node,
      to: current,
      edge: predecessor.edge,
      reversed: predecessor.reversed,
    });
    current = predecessor.node;
  }

  return { distance: distances.get(targetNode), steps };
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

const nodeLayer = new ol.layer.Vector({
  source: new ol.source.Vector({ features: nodeFeatures }),
  style: (feature) => new ol.style.Style({
    image: new ol.style.Circle({
      radius: 10,
      fill: new ol.style.Fill({ color: "#fff" }),
      stroke: new ol.style.Stroke({ color: "#1d4ed8", width: 2.5 }),
    }),
    text: new ol.style.Text({
      text: feature.get("node").letter,
      font: "700 12px system-ui, sans-serif",
      fill: new ol.style.Fill({ color: "#153e9c" }),
      textAlign: "center",
      textBaseline: "middle",
    }),
  }),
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
  layers: [buildingLayer, roadLayer, arrowLayer, nodeLayer, routeLayer],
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

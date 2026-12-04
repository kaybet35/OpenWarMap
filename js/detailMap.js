/* Strict isolated single-hex Leaflet Detail Map controller matching Foxhole MapStyle.json. */

import { MAP_STYLE, OWNER_COLORS, iconName, iconSortOrder, itemFilterKey } from "./config.js";
import { DETAIL_WIDTH, DETAIL_HEIGHT, TILES_BY_NAME, regionImageUrl } from "./layout.js";
import { getRegionGeometry, isOpposingEdge } from "./geometry.js";
import { createSyncedCanvasLayer, drawPolygon, drawLines, drawMapText, drawHexGrid, drawMarker } from "./worldMap.js";

const DETAIL_BOUNDS = [
  [-DETAIL_HEIGHT, 0],
  [0, DETAIL_WIDTH]
];

export function createDetailMap({ container, loadingEl, tooltipEl, state }) {
  const maxBounds = [
    [-DETAIL_HEIGHT - 220, -260],
    [220, DETAIL_WIDTH + 260]
  ];

  const map = L.map(container, {
    crs: L.CRS.Simple,
    minZoom: -2.5,
    maxZoom: 3.5,
    zoomSnap: 0.25,
    zoomDelta: 0.5,
    wheelPxPerZoomLevel: 90,
    attributionControl: false,
    zoomControl: false,
    maxBounds,
    maxBoundsViscosity: 0.9,
    preferCanvas: true
  });

  let imageOverlay = null;
  let hits = [];
  let tooltipKey = "";
  let rafId = 0;

  function drawOverlay(ctx, leafletMap) {
    hits = [];
    if (!state.selected) return;
    const region = state.regions.get(state.selected);
    if (!region) return;

    const origin = leafletMap.latLngToContainerPoint([0, 0]);
    const scale = leafletMap.getZoomScale(leafletMap.getZoom(), 0);
    const width = DETAIL_WIDTH * scale;
    const height = DETAIL_HEIGHT * scale;

    const tile = TILES_BY_NAME.get(state.selected);
    if (tile) {
      const project = p => ({
        x: origin.x + ((p.x - tile.bounds.x) / tile.bounds.width) * width,
        y: origin.y + ((p.y - tile.bounds.y) / tile.bounds.height) * height
      });

      if (state.detailLayers.subregions || state.detailLayers.frontline) {
        const geom = getRegionGeometry(region, tile);

        if (state.detailLayers.subregions) {
          for (const cell of geom.cells) {
            const color = OWNER_COLORS[cell.owner];
            if (!color) continue;
            drawPolygon(ctx, cell.polygon, project);
            ctx.fillStyle = color;
            ctx.fill();
          }
          drawLines(
            ctx,
            geom.edges.filter(e => e.cells.length > 1),
            project,
            MAP_STYLE.subregionBorderColor,
            MAP_STYLE.subregionBorderThickness
          );
        }

        if (state.detailLayers.frontline) {
          drawLines(
            ctx,
            geom.edges.filter(isOpposingEdge),
            project,
            MAP_STYLE.frontlineColor,
            Math.max(1.8, 2.4 * scale)
          );
        }
      }

      if (state.detailLayers.mapGrid) {
        drawHexGrid(ctx, tile.polygon, tile.bounds, project, scale >= 0.9);
      }

      // Outer hex border matching HexBorderColour & HexBorderThickness
      drawPolygon(ctx, tile.polygon, project);
      ctx.strokeStyle = MAP_STYLE.hexBorderColor;
      ctx.lineWidth = Math.max(1.5, MAP_STYLE.hexBorderThickness * scale * 0.75);
      ctx.stroke();
    }

    // In-game Foxhole keeps detail icons at a fixed crisp screen size (~26px) when zooming in
    // so clustered town structures separate cleanly instead of scaling up into overlap.
    const iconSize = scale >= 0.85 ? 26 : Math.max(16, 26 * (scale / 0.85));
    const sortedItems = [...region.items].sort((a, b) => iconSortOrder(a) - iconSortOrder(b));

    for (const item of sortedItems) {
      if (state.hiddenIcons.has(itemFilterKey(item))) continue;
      const x = origin.x + item.x * width;
      const y = origin.y + item.y * height;
      drawMarker(ctx, item, x, y, iconSize);
      hits.push({ x, y, r: Math.max(11, iconSize * 0.62), item });
    }

    // Location labels stay crisp & tightly bounded across zoom (16px Major / 11px Minor)
    if (state.detailLayers.labels) {
      const majorPx = Math.min(18, Math.max(11, MAP_STYLE.majorLabelFontSize * Math.min(1.12, Math.max(0.7, scale))));
      const minorPx = majorPx * (MAP_STYLE.minorLabelFontSize / MAP_STYLE.majorLabelFontSize);
      const outlinePx = 1.05;

      for (const label of region.labels) {
        const isMajor = label.mapMarkerType === "Major";
        const lx = origin.x + label.x * width;
        const ly = origin.y + label.y * height;
        drawMapText(ctx, label.text, lx, ly, isMajor ? majorPx : minorPx, outlinePx);
      }
    }
  }

  const overlayLayer = createSyncedCanvasLayer(drawOverlay);
  overlayLayer.addTo(map);

  function hideTooltip() {
    tooltipEl.classList.add("hidden");
    tooltipKey = "";
  }

  function showTooltipAt(containerPoint) {
    const { x, y } = containerPoint;
    let hit = null;
    for (let i = hits.length - 1; i >= 0; i--) {
      const c = hits[i];
      if ((x - c.x) ** 2 + (y - c.y) ** 2 <= c.r ** 2) {
        hit = c;
        break;
      }
    }
    if (!hit) {
      hideTooltip();
      return;
    }

    const item = hit.item;
    const key = `detail:${item.iconType}:${item.x}:${item.y}:${state.revision}`;
    if (key !== tooltipKey) {
      const heading = document.createElement("strong");
      heading.textContent = iconName(item.iconType);
      const nodes = [heading];

      const teamText =
        item.teamId === "WARDENS"
          ? "Wardens"
          : item.teamId === "COLONIALS"
            ? "Colonials"
            : "Neutral";
      const teamSpan = document.createElement("span");
      teamSpan.textContent = teamText;
      if (item.teamId === "WARDENS") teamSpan.className = "warden-text";
      if (item.teamId === "COLONIALS") teamSpan.className = "colonial-text";
      nodes.push(document.createElement("br"), teamSpan);

      const flags = [
        [1, "Victory Base"],
        [4, "Build Site"],
        [16, "Scorched"],
        [32, "Town Claimed"]
      ];
      const names = flags.filter(([mask]) => item.flags & mask).map(([, name]) => name);
      if (names.length) {
        const flagSpan = document.createElement("span");
        flagSpan.textContent = names.join(" · ");
        nodes.push(document.createElement("br"), flagSpan);
      }

      tooltipEl.replaceChildren(...nodes);
      tooltipKey = key;
    }

    tooltipEl.classList.remove("hidden");
    const size = map.getSize();
    tooltipEl.style.left = Math.max(8, Math.min(x + 14, size.x - tooltipEl.offsetWidth - 8)) + "px";
    tooltipEl.style.top = Math.max(8, Math.min(y + 14, size.y - tooltipEl.offsetHeight - 8)) + "px";
  }

  map.on("mousemove", e => {
    if (e.originalEvent?.pointerType === "touch") return;
    showTooltipAt(e.containerPoint);
  });
  map.on("click", e => showTooltipAt(e.containerPoint));
  map.on("mouseout movestart zoomstart", hideTooltip);

  function updateMinZoom() {
    const fitZoom = map.getBoundsZoom(DETAIL_BOUNDS, false, L.point(20, 20));
    if (Number.isFinite(fitZoom)) {
      const minZoom = Math.floor((fitZoom - 0.25) * 4) / 4;
      map.setMinZoom(minZoom);
      if (map.getZoom() < minZoom) map.setZoom(minZoom, { animate: false });
    }
  }

  function fitRegion(animate = false) {
    map.invalidateSize(false);
    updateMinZoom();
    map.fitBounds(DETAIL_BOUNDS, { padding: [20, 20], animate });
  }

  function loadRegionImage(mapName) {
    hideTooltip();
    if (imageOverlay) {
      map.removeLayer(imageOverlay);
      imageOverlay = null;
    }

    loadingEl.textContent = "Loading region map…";
    loadingEl.style.display = "block";

    const url = regionImageUrl(mapName);
    imageOverlay = L.imageOverlay(url, DETAIL_BOUNDS, { interactive: false });
    imageOverlay.once("load", () => {
      if (state.selected === mapName) loadingEl.style.display = "none";
    });
    imageOverlay.once("error", () => {
      if (state.selected === mapName) {
        loadingEl.textContent = "Local region map unavailable";
        loadingEl.style.display = "block";
      }
    });
    imageOverlay.addTo(map);
    fitRegion(false);
    requestRedraw();
  }

  function clear() {
    hideTooltip();
    if (imageOverlay) {
      map.removeLayer(imageOverlay);
      imageOverlay = null;
    }
    hits = [];
  }

  function requestRedraw() {
    if (rafId) return;
    rafId = requestAnimationFrame(() => {
      rafId = 0;
      overlayLayer.redraw();
    });
  }

  return {
    map,
    loadRegionImage,
    fitRegion,
    clear,
    hideTooltip,
    requestRedraw,
    invalidateSize() {
      map.invalidateSize(false);
      updateMinZoom();
      requestRedraw();
    }
  };
}

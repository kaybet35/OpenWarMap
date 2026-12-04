/* Leaflet-powered World Overview map using multi-level WebP tiles + Foxhole MapStyle canvas overlay. */

import { COLORS, MAP_STYLE, OWNER_COLORS, iconSortOrder, itemFilterKey } from "./config.js";
import {
  TILES,
  WORLD_WIDTH,
  WORLD_HEIGHT,
  MAX_NATIVE_ZOOM,
  WORLD_SCALE_DIVISOR,
  worldToLatLng,
  latLngToWorld
} from "./layout.js";
import { contains, getRegionGeometry, getWorldFrontlines } from "./geometry.js";
import { getTintedIcon, getVictoryHalo } from "./icons.js";

const EMPTY_TILE_URI =
  "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";

const WORLD_BOUNDS = [
  worldToLatLng(0, WORLD_HEIGHT),
  worldToLatLng(WORLD_WIDTH, 0)
];

/**
 * Custom Leaflet Layer that renders a viewport-sized HiDPI canvas synced to
 * pan/zoom/resize and smoothly transformed in lockstep with Leaflet's zoom animation.
 */
export function createSyncedCanvasLayer(drawFn) {
  const CanvasLayer = L.Layer.extend({
    onAdd(map) {
      this._map = map;
      this._zooming = false;
      this._center = null;
      this._zoom = null;
      this._canvas = L.DomUtil.create("canvas", "owm-canvas-overlay leaflet-zoom-animated");
      this._canvas.style.pointerEvents = "none";
      map.getPanes().overlayPane.appendChild(this._canvas);

      map.on("zoomstart", this._onZoomStart, this);
      map.on("zoomanim", this._animateZoom, this);
      map.on("zoomend", this._onZoomEnd, this);
      map.on("move", this._onMove, this);
      map.on("moveend viewreset resize", this._redraw, this);
      this._redraw();
    },

    onRemove(map) {
      map.off("zoomstart", this._onZoomStart, this);
      map.off("zoomanim", this._animateZoom, this);
      map.off("zoomend", this._onZoomEnd, this);
      map.off("move", this._onMove, this);
      map.off("moveend viewreset resize", this._redraw, this);
      L.DomUtil.remove(this._canvas);
      this._canvas = null;
      this._map = null;
    },

    redraw() {
      if (!this._map || this._zooming) return;
      this._redraw();
    },

    _onZoomStart() {
      this._zooming = true;
    },

    _onZoomEnd() {
      this._zooming = false;
      this._redraw();
    },

    _onMove() {
      if (!this._zooming) this._redraw();
    },

    _animateZoom(e) {
      this._zooming = true;
      if (!this._canvas || this._center === null || this._zoom === null) return;
      const scale = this._map.getZoomScale(e.zoom, this._zoom);
      const viewHalf = this._map.getSize().multiplyBy(0.5);
      const currentCenterPoint = this._map.project(this._center, e.zoom);
      const offset = viewHalf
        .multiplyBy(-scale)
        .add(currentCenterPoint)
        .subtract(this._map._getNewPixelOrigin(e.center, e.zoom));
      L.DomUtil.setTransform(this._canvas, offset, scale);
    },

    _redraw() {
      if (!this._map || !this._canvas || this._zooming) return;
      const size = this._map.getSize();
      if (!size.x || !size.y) return;

      this._center = this._map.getCenter();
      this._zoom = this._map.getZoom();

      const topLeft = this._map.containerPointToLayerPoint([0, 0]);
      L.DomUtil.setPosition(this._canvas, topLeft);

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const bw = Math.max(1, Math.round(size.x * dpr));
      const bh = Math.max(1, Math.round(size.y * dpr));
      if (this._canvas.width !== bw) this._canvas.width = bw;
      if (this._canvas.height !== bh) this._canvas.height = bh;
      this._canvas.style.width = size.x + "px";
      this._canvas.style.height = size.y + "px";

      const ctx = this._canvas.getContext("2d");
      ctx.setTransform(bw / size.x, 0, 0, bh / size.y, 0, 0);
      ctx.clearRect(0, 0, size.x, size.y);

      drawFn(ctx, this._map, size);
    }
  });

  return new CanvasLayer();
}

export function drawPolygon(ctx, points, project) {
  ctx.beginPath();
  for (let i = 0; i < points.length; i++) {
    const p = project(points[i]);
    if (i) ctx.lineTo(p.x, p.y);
    else ctx.moveTo(p.x, p.y);
  }
  ctx.closePath();
}

export function drawLines(ctx, edges, project, color, width) {
  if (!edges.length) return;
  ctx.beginPath();
  for (const edge of edges) {
    const a = project(edge.a);
    const b = project(edge.b);
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
  }
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.stroke();
}

/**
 * Renders text matching Foxhole's MapStyle.json TextBlockStyle:
 * Renner/Jost, #475D5D fill inside a crisp 1px #C5B79B parchment outline.
 */
export function drawMapText(ctx, text, x, y, fontSizePx, outlinePx = MAP_STYLE.textOutlineSize, alpha = 1) {
  if (fontSizePx < 5 || alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = `500 ${fontSizePx}px Jost, system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  ctx.miterLimit = 2;
  ctx.lineWidth = Math.max(1.4, outlinePx * 2);
  ctx.strokeStyle = MAP_STYLE.textOutline;
  ctx.fillStyle = MAP_STYLE.textFill;
  ctx.strokeText(text, x, y);
  ctx.fillText(text, x, y);
  ctx.restore();
}

/**
 * Computes Foxhole's exact tactical grid callout (e.g. "H8k4") matching FUN_140975d50:
 * WorldExtent [-109199.999997, -94499.99999580907] .. [109199.999997, 94499.99999580907]
 * with exact 12500 x 12500 in-game unit cells and 3x3 numpad keypads.
 */
export function getGridCallout(nx, ny) {
  if (nx < 0 || nx >= 1 || ny < 0 || ny >= 1) return "";
  const cell = MAP_STYLE.gridCellSize;
  const wx = nx * MAP_STYLE.worldExtentWidth;
  const wy = ny * MAP_STYLE.worldExtentHeight;
  const col = Math.floor(wx / cell);
  const row = Math.floor(wy / cell);
  const kx = Math.min(2, Math.floor(((wx - col * cell) / cell) * 3));
  const ky = Math.min(2, Math.floor(((wy - row * cell) / cell) * 3));
  // Foxhole keypad follows numpad order: top row 7,8,9; mid 4,5,6; bottom 1,2,3
  const keypad = (2 - ky) * 3 + kx + 1;
  return `${String.fromCharCode(65 + col)}${row + 1}k${keypad}`;
}

/**
 * Draws Foxhole's exact 12500x12500 tactical map grid over WorldExtent
 * (17.472 cols A-R x 15.12 rows 1-16) + 3x3 keypad subdivisions clipped to the hex.
 */
export function drawHexGrid(ctx, polygon, bounds, project, showKeypads) {
  const topLeft = project({ x: bounds.x, y: bounds.y });
  const bottomRight = project({ x: bounds.x + bounds.width, y: bounds.y + bounds.height });
  const w = bottomRight.x - topLeft.x;
  const h = bottomRight.y - topLeft.y;
  const cellW = w * (MAP_STYLE.gridCellSize / MAP_STYLE.worldExtentWidth);
  const cellH = h * (MAP_STYLE.gridCellSize / MAP_STYLE.worldExtentHeight);
  if (cellW < 14) return;

  const numCols = Math.ceil(MAP_STYLE.worldExtentWidth / MAP_STYLE.gridCellSize);  // 18 (A-R)
  const numRows = Math.ceil(MAP_STYLE.worldExtentHeight / MAP_STYLE.gridCellSize); // 16 (1-16)

  ctx.save();
  drawPolygon(ctx, polygon, project);
  ctx.clip();

  // 3x3 keypad sub-grid when zoomed in
  if (showKeypads && cellW >= 42) {
    ctx.beginPath();
    for (let c = 0; c < numCols; c++) {
      for (let k = 1; k <= 2; k++) {
        const x = topLeft.x + (c + k / 3) * cellW;
        if (x > bottomRight.x) break;
        ctx.moveTo(x, topLeft.y);
        ctx.lineTo(x, bottomRight.y);
      }
    }
    for (let r = 0; r < numRows; r++) {
      for (let k = 1; k <= 2; k++) {
        const y = topLeft.y + (r + k / 3) * cellH;
        if (y > bottomRight.y) break;
        ctx.moveTo(topLeft.x, y);
        ctx.lineTo(bottomRight.x, y);
      }
    }
    ctx.strokeStyle = MAP_STYLE.gridKeypadLineColor;
    ctx.lineWidth = 0.65;
    ctx.stroke();
  }

  // Main 12500x12500 grid lines anchored at WorldExtent.Minimum
  ctx.beginPath();
  for (let c = 1; c < numCols; c++) {
    const x = topLeft.x + c * cellW;
    ctx.moveTo(x, topLeft.y);
    ctx.lineTo(x, bottomRight.y);
  }
  for (let r = 1; r < numRows; r++) {
    const y = topLeft.y + r * cellH;
    ctx.moveTo(topLeft.x, y);
    ctx.lineTo(bottomRight.x, y);
  }
  ctx.strokeStyle = MAP_STYLE.gridLineColor;
  ctx.lineWidth = MAP_STYLE.gridLineThickness;
  ctx.stroke();

  // Column letters (A-R) and row numbers (1-16) inside top-left of cells
  if (cellW >= 24) {
    const fontPx = Math.min(11, Math.max(7.5, cellW * 0.16));
    ctx.font = `600 ${fontPx}px Jost, system-ui, sans-serif`;
    ctx.fillStyle = MAP_STYLE.gridTextColor;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    for (let c = 0; c < numCols; c++) {
      const letter = String.fromCharCode(65 + c);
      const x = topLeft.x + c * cellW + 3;
      if (x > bottomRight.x) break;
      for (let r = 0; r < numRows; r++) {
        const y = topLeft.y + r * cellH + 2;
        if (y > bottomRight.y) break;
        ctx.fillText(letter + (r + 1), x, y);
      }
    }
  }

  ctx.restore();
}

export function drawMarker(ctx, item, x, y, size) {
  const isVictory = !!(item.flags & 1);
  const isScorched = !!(item.flags & 16);
  const image = getTintedIcon(item.iconType, item.teamId, item.flags);

  // 1. Victory Town circular backdrop (TownBaseBrush: MapIconVictory.png)
  // Matches FUN_141000e90: only rendered when IsVictoryBase (0x01) && !IsScorched (0x10),
  // at exact 1.125x main icon size (48 * 0.75 / 32).
  if (isVictory && !isScorched) {
    const halo = getVictoryHalo();
    if (halo) {
      const haloSize = size * MAP_STYLE.victoryHaloRatio;
      ctx.drawImage(halo, x - haloSize / 2, y - haloSize / 2, haloSize, haloSize);
    }
  }

  // 2. Main structure/resource icon (TownBaseTier1-3, ScorchedTown, Relic, etc.)
  if (image) {
    ctx.globalAlpha = item.teamId === "NONE" && !isScorched ? 0.85 : 1;
    ctx.drawImage(image, x - size / 2, y - size / 2, size, size);
    ctx.globalAlpha = 1;
  } else {
    ctx.font = `600 ${size * 0.5}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineWidth = (size * 2) / 9;
    ctx.strokeStyle = "rgba(0,0,0,0.85)";
    ctx.strokeText(String(item.iconType), x, y);
    ctx.fillStyle = isScorched ? MAP_STYLE.scorchedColor : (COLORS[item.teamId] || COLORS.NONE);
    ctx.fillText(String(item.iconType), x, y);
  }
}

export function createWorldMap({ container, loadingEl, tooltipEl, state, formatters }) {
  const padX = (WORLD_WIDTH / WORLD_SCALE_DIVISOR) * 0.25;
  const padY = (WORLD_HEIGHT / WORLD_SCALE_DIVISOR) * 0.25;
  const maxBounds = [
    [-WORLD_HEIGHT / WORLD_SCALE_DIVISOR - padY, -padX],
    [padY, WORLD_WIDTH / WORLD_SCALE_DIVISOR + padX]
  ];

  const map = L.map(container, {
    crs: L.CRS.Simple,
    minZoom: 0,
    maxZoom: MAX_NATIVE_ZOOM + 1.5,
    zoomSnap: 0.25,
    zoomDelta: 0.5,
    wheelPxPerZoomLevel: 90,
    attributionControl: false,
    zoomControl: false,
    maxBounds,
    maxBoundsViscosity: 0.85,
    preferCanvas: true
  });

  let manifest = null;
  let tileLayer = null;
  let rafId = 0;

  const ManifestTileLayer = L.TileLayer.extend({
    getTileUrl(coords) {
      if (!manifest) return EMPTY_TILE_URI;
      const zMap = manifest.tiles[String(coords.z)];
      const col = zMap?.[String(coords.x)];
      if (!col || !col.includes(coords.y)) return EMPTY_TILE_URI;
      return `img/tiles/${coords.z}/${coords.x}/${coords.y}.webp`;
    }
  });

  function drawOverlay(ctx, leafletMap, size) {
    const zoom = leafletMap.getZoom();
    const scale = leafletMap.getZoomScale(zoom, MAX_NATIVE_ZOOM); // container px per world px
    const origin = leafletMap.latLngToContainerPoint([0, 0]);
    const project = p => ({ x: origin.x + p.x * scale, y: origin.y + p.y * scale });

    // In-game Foxhole icons stay near fixed screen size when zoomed in (24px)
    // and only step down gently when zoomed far out so 53 hexes stay readable.
    const symbolScale = (scale * WORLD_WIDTH) / 1280;
    const zoomT = Math.max(0, Math.min(1, (zoom - 1.5) / 2.25));
    const worldIconPx = 14 + zoomT * 10; // 14px zoomed out -> fixed 24px at z >= 3.75
    const hexBorderWidth = Math.min(4.0, Math.max(1.0, MAP_STYLE.hexBorderThickness * scale * 2.4));
    const subBorderWidth = MAP_STYLE.subregionBorderThickness;
    const margin = 48 * Math.max(1, symbolScale);

    const activeMaps = state.maps.length ? new Set(state.maps) : null;

    const visible = TILES.filter(tile => {
      const p = project(tile.bounds);
      return (
        p.x <= size.x + margin &&
        p.y <= size.y + margin &&
        p.x + tile.bounds.width * scale >= -margin &&
        p.y + tile.bounds.height * scale >= -margin
      );
    });

    let maxCasualties = 0;
    if (state.layers.casualtyHeatmap) {
      for (const region of state.regions.values()) {
        maxCasualties = Math.max(maxCasualties, formatters.casualties(region.report));
      }
    }

    const entries = [];
    if (state.layers.territoryOwnership || state.layers.frontline) {
      for (const tile of TILES) {
        const region = state.regions.get(tile.mapName);
        if (region) entries.push({ tile, region, geometry: getRegionGeometry(region, tile) });
      }
    }

    // 1. Disabled hex dimming, casualty heatmap, Voronoi sub-regions, and hex borders
    for (const tile of visible) {
      const region = state.regions.get(tile.mapName);

      if (activeMaps && !activeMaps.has(tile.mapName)) {
        drawPolygon(ctx, tile.polygon, project);
        ctx.fillStyle = MAP_STYLE.disabledRegionFill;
        ctx.fill();
      }

      if (maxCasualties && region) {
        const count = formatters.casualties(region.report);
        if (count) {
          drawPolygon(ctx, tile.polygon, project);
          ctx.fillStyle = `rgba(158, 48, 49, ${0.12 + Math.sqrt(count / maxCasualties) * 0.45})`;
          ctx.fill();
        }
      }

      if (region && state.layers.territoryOwnership) {
        const geom = getRegionGeometry(region, tile);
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
          subBorderWidth
        );
      }

      if (state.layers.mapGrid && zoom >= MAP_STYLE.zoomThresholds.mapGridMin) {
        drawHexGrid(ctx, tile.polygon, tile.bounds, project, zoom >= 4.75);
      }

      drawPolygon(ctx, tile.polygon, project);
      ctx.strokeStyle = MAP_STYLE.hexBorderColor;
      ctx.lineWidth = hexBorderWidth;
      ctx.stroke();
    }

    // 2. Cross-region frontline (StandardColour.Red #9E3031)
    if (state.layers.frontline) {
      const frontWidth = Math.min(4.2, Math.max(1.4, 1.8 * symbolScale));
      drawLines(ctx, getWorldFrontlines(entries), project, MAP_STYLE.frontlineColor, frontWidth);
    }

    // 3. Map markers & bases sorted by official MapStyle.json SortOrder
    for (const tile of visible) {
      const region = state.regions.get(tile.mapName);
      if (!region || !region.items.length) continue;

      const sortedItems = [...region.items].sort((a, b) => iconSortOrder(a) - iconSortOrder(b));
      for (const item of sortedItems) {
        if (state.worldHiddenIcons.has(itemFilterKey(item))) continue;
        const p = project({
          x: tile.bounds.x + item.x * tile.bounds.width,
          y: tile.bounds.y + item.y * tile.bounds.height
        });
        const isBase = !!(item.flags & 1) || item.iconType === 56 || item.iconType === 57 || item.iconType === 58 || item.iconType === 45 || item.iconType === 46 || item.iconType === 47;
        drawMarker(ctx, item, p.x, p.y, isBase ? worldIconPx : worldIconPx * 0.9);
      }
    }

    // 4. Major & Minor location labels (zoom-gated per MapElementVisibilityZoomThresholds)
    const showMajor = state.layers.majorLocations && zoom >= MAP_STYLE.zoomThresholds.majorLabelsMin;
    const showMinor = state.layers.minorLocations && zoom >= MAP_STYLE.zoomThresholds.minorLabelsMin;
    if (showMajor || showMinor) {
      const majorPx = Math.min(18, Math.max(10, MAP_STYLE.majorLabelFontSize * Math.min(1.1, Math.max(0.65, scale * 1.35))));
      const minorPx = majorPx * (MAP_STYLE.minorLabelFontSize / MAP_STYLE.majorLabelFontSize);
      const outlinePx = 1.05;

      for (const tile of visible) {
        const region = state.regions.get(tile.mapName);
        for (const label of region?.labels || []) {
          const major = label.mapMarkerType === "Major";
          if (major ? !showMajor : label.mapMarkerType !== "Minor" || !showMinor) {
            continue;
          }
          const p = project({
            x: tile.bounds.x + label.x * tile.bounds.width,
            y: tile.bounds.y + label.y * tile.bounds.height
          });
          drawMapText(ctx, label.text, p.x, p.y, major ? majorPx : minorPx, outlinePx);
        }
      }
    }

    // 5. Region names (hidden when zoomed deep per MapElementVisibilityZoomThresholds.MapNames)
    if (state.layers.regionNames && zoom <= MAP_STYLE.zoomThresholds.mapNamesMax) {
      const nameAlpha = zoom <= 3.5 ? 1 : Math.max(0, 1 - (zoom - 3.5) / (MAP_STYLE.zoomThresholds.mapNamesMax - 3.5));
      const namePx = Math.min(26, Math.max(9.5, 13.5 * symbolScale));
      const outlinePx = Math.min(1.5, Math.max(0.9, MAP_STYLE.textOutlineSize * Math.min(1.4, symbolScale * 0.85)));
      for (const tile of visible) {
        const p = project(tile);
        drawMapText(ctx, tile.name, p.x, p.y, namePx, outlinePx, nameAlpha);
      }
    }
  }

  const overlayLayer = createSyncedCanvasLayer(drawOverlay);
  overlayLayer.addTo(map);

  // Hover casualty tooltip
  let tooltipKey = "";

  function hideTooltip() {
    tooltipEl.classList.add("hidden");
    tooltipKey = "";
  }

  function findHexAtLatLng(latlng) {
    const pt = latLngToWorld(latlng);
    return TILES.find(
      tile =>
        Math.abs(pt.x - tile.x) <= 514 &&
        Math.abs(pt.y - tile.y) <= 446 &&
        contains(pt, tile.polygon)
    );
  }

  map.on("mousemove", e => {
    if (e.originalEvent?.pointerType === "touch") return;
    const pt = latLngToWorld(e.latlng);
    const tile = TILES.find(
      t =>
        Math.abs(pt.x - t.x) <= 514 &&
        Math.abs(pt.y - t.y) <= 446 &&
        contains(pt, t.polygon)
    );
    if (!tile) {
      hideTooltip();
      return;
    }

    const callout =
      map.getZoom() >= MAP_STYLE.zoomThresholds.majorLabelsMin
        ? getGridCallout(
            (pt.x - tile.bounds.x) / tile.bounds.width,
            (pt.y - tile.bounds.y) / tile.bounds.height
          )
        : "";
    const key = `world:${tile.mapName}:${callout}:${state.revision}`;
    if (key !== tooltipKey) {
      const heading = document.createElement("strong");
      heading.textContent = callout ? `${tile.name} · ${callout}` : tile.name;
      const nodes = [heading];
      const report = state.regions.get(tile.mapName)?.report;
      if (report) {
        const w = report.wardenCasualties || 0;
        const c = report.colonialCasualties || 0;
        const t = w + c;
        const rank = state.ranks.get(tile.mapName);
        const rows = [
          `Warden Casualties: ${formatters.number(w)} (${formatters.percent(w, t)})`,
          `Colonial Casualties: ${formatters.number(c)} (${formatters.percent(c, t)})`,
          `Total Casualties: ${formatters.number(t)}${rank ? ` (#${rank.casualties} / ${rank.total})` : ""}`,
          `Enlistments: ${formatters.number(report.totalEnlistments)}${rank ? ` (#${rank.enlistments} / ${rank.total})` : ""}`
        ];
        for (const row of rows) {
          const span = document.createElement("span");
          span.textContent = row;
          if (row.startsWith("Warden")) span.className = "warden-text";
          if (row.startsWith("Colonial")) span.className = "colonial-text";
          nodes.push(document.createElement("br"), span);
        }
      }
      tooltipEl.replaceChildren(...nodes);
      tooltipKey = key;
    }

    tooltipEl.classList.remove("hidden");
    const size = map.getSize();
    const x = e.containerPoint.x;
    const y = e.containerPoint.y;
    tooltipEl.style.left = Math.max(8, Math.min(x + 14, size.x - tooltipEl.offsetWidth - 8)) + "px";
    tooltipEl.style.top = Math.max(8, Math.min(y + 14, size.y - tooltipEl.offsetHeight - 8)) + "px";
  });

  map.on("mouseout movestart zoomstart", hideTooltip);

  function updateMinZoom() {
    const fitZoom = map.getBoundsZoom(WORLD_BOUNDS, false, L.point(16, 16));
    if (Number.isFinite(fitZoom)) {
      const minZoom = Math.max(0, Math.floor((fitZoom - 0.25) * 4) / 4);
      map.setMinZoom(minZoom);
      if (map.getZoom() < minZoom) map.setZoom(minZoom, { animate: false });
    }
  }

  function fitWorld(animate = false) {
    map.invalidateSize(false);
    updateMinZoom();
    map.fitBounds(WORLD_BOUNDS, { padding: [16, 16], animate });
  }

  function requestRedraw() {
    if (rafId) return;
    rafId = requestAnimationFrame(() => {
      rafId = 0;
      overlayLayer.redraw();
    });
  }

  async function initTiles() {
    try {
      const res = await fetch("img/tiles/manifest.json");
      if (!res.ok) throw new Error("Manifest HTTP " + res.status);
      manifest = await res.json();
      tileLayer = new ManifestTileLayer("", {
        tileSize: manifest.tileSize || 256,
        minNativeZoom: manifest.minZoom ?? 0,
        maxNativeZoom: manifest.maxZoom ?? MAX_NATIVE_ZOOM,
        noWrap: true,
        bounds: WORLD_BOUNDS,
        keepBuffer: 2
      });
      tileLayer.once("load", () => {
        loadingEl.style.display = "none";
      });
      tileLayer.addTo(map);
      fitWorld(false);
    } catch {
      loadingEl.textContent = "World map tiles unavailable. Run scripts/build_tiles.py.";
      loadingEl.style.display = "block";
    }
  }

  initTiles();

  return {
    map,
    fitWorld,
    requestRedraw,
    hideTooltip,
    invalidateSize() {
      map.invalidateSize(false);
      updateMinZoom();
      requestRedraw();
    }
  };
}

/* Application entry point wiring WarAPI store, Leaflet maps, and floating UI controls. */

import { regionDisplayName } from "./layout.js";
import { createStore, DEFAULT_WORLD_LAYERS, DEFAULT_DETAIL_LAYERS } from "./api.js";
import { createWorldMap } from "./worldMap.js";
import { createDetailMap } from "./detailMap.js";
import { createLayerMenus } from "./layers.js";
import { createUI } from "./ui.js";
import { setIconLoadCallback } from "./icons.js";

function setupCollapsibleControls() {
  const session = document.querySelector(".session-controls");
  const toggles = document.querySelectorAll(".mobile-panel-toggle");
  const mainEl = document.getElementById("main");
  const updatePosition = () => {
    mainEl.style.setProperty("--tools-top", session.offsetTop + session.offsetHeight + 8 + "px");
  };

  for (const toggle of toggles) {
    toggle.addEventListener("click", () => {
      const expanded = toggle.getAttribute("aria-expanded") !== "true";
      toggle.setAttribute("aria-expanded", String(expanded));
      if (!expanded) {
        const panel = document.getElementById(toggle.getAttribute("aria-controls"));
        for (const menu of panel.querySelectorAll("details[open]")) menu.open = false;
      }
      updatePosition();
    });
  }

  document.querySelector(".skip-link")?.addEventListener("click", () => {
    session.querySelector(".mobile-panel-toggle")?.setAttribute("aria-expanded", "true");
    updatePosition();
  });

  if (typeof ResizeObserver === "function") {
    new ResizeObserver(updatePosition).observe(session);
  } else {
    window.addEventListener("resize", updatePosition, { passive: true });
  }
  updatePosition();
}

function init() {
  const ui = {};
  document.querySelectorAll("[id]").forEach(el => { ui[el.id] = el; });

  let worldMap = null;
  let detailMap = null;
  let layerMenus = null;
  let uiCtrl = null;
  let returnFocus = null;

  const store = createStore({
    onStatus(type, text) {
      uiCtrl.setStatus(type, text);
    },
    onWorldRefreshed(failedCount) {
      uiCtrl.setText(
        "lastRefresh",
        (failedCount ? "Checked " : "Updated ") + new Date().toLocaleTimeString()
      );
    },
    onDataUpdated(detailError = null) {
      uiCtrl.updateSummary();
      uiCtrl.updateDetail(detailError);
      layerMenus.update();
      worldMap.requestRedraw();
      detailMap.requestRedraw();
    },
    onOpenRegion(name) {
      returnFocus = document.activeElement;
      worldMap.hideTooltip();
      ui.worldPanel.hidden = true;
      ui.detailPanel.hidden = false;
      ui.detailPanel.classList.remove("hidden");
      ui.closeDetail.hidden = false;
      ui.closeDetail.classList.remove("hidden");

      const title = regionDisplayName(name);
      uiCtrl.setText("detailTitle", title);
      ui.detailMap.setAttribute("aria-label", "Map of " + title);
      uiCtrl.syncView();
      uiCtrl.updateDetail();
      layerMenus.update();

      const focusTarget = ui.detailTitle.getClientRects?.().length === 0 ? ui.closeDetail : ui.detailTitle;
      focusTarget?.focus?.({ preventScroll: true });

      detailMap.loadRegionImage(name);
    },
    onCloseRegion() {
      const restoreFocus =
        document.activeElement === ui.closeDetail || ui.detailPanel.contains(document.activeElement);
      detailMap.clear();
      ui.closeDetail.hidden = true;
      ui.closeDetail.classList.add("hidden");
      ui.detailPanel.hidden = true;
      ui.detailPanel.classList.add("hidden");
      ui.worldPanel.hidden = false;
      uiCtrl.syncView();

      if (restoreFocus) {
        (returnFocus?.isConnected ? returnFocus : ui.regionSelect).focus?.();
      }
      worldMap.invalidateSize();
    }
  });

  const { state } = store;
  uiCtrl = createUI(ui, state);

  worldMap = createWorldMap({
    container: ui.worldMap,
    loadingEl: ui.worldLoading,
    tooltipEl: ui.worldTooltip,
    state,
    formatters: uiCtrl.formatters
  });

  detailMap = createDetailMap({
    container: ui.detailMap,
    loadingEl: ui.detailLoading,
    tooltipEl: ui.detailTooltip,
    state
  });

  layerMenus = createLayerMenus({
    state,
    worldMenu: ui.worldIconLayerMenu,
    worldList: ui.worldIconLayerList,
    detailMenu: ui.detailIconLayerMenu,
    detailList: ui.detailIconLayerList,
    onChange(view) {
      if (view === "detail") detailMap.requestRedraw();
      else worldMap.requestRedraw();
    }
  });

  setIconLoadCallback(() => {
    if (state.selected) detailMap.requestRedraw();
    else worldMap.requestRedraw();
  });

  // Wire controls
  ui.shardSelect.value = state.shard;
  ui.shardSelect.addEventListener("change", () => {
    worldMap.hideTooltip();
    detailMap.hideTooltip();
    store.switchShard(ui.shardSelect.value);
  });

  ui.refreshButton.addEventListener("click", () => {
    store.refresh();
    if (state.selected) store.refreshDetail();
  });

  ui.closeDetail.addEventListener("click", () => store.closeRegion());

  ui.regionSelect.addEventListener("change", () => {
    worldMap.hideTooltip();
    if (ui.regionSelect.value) store.openRegion(ui.regionSelect.value);
    else store.closeRegion();
  });

  const detailCheckboxes = [
    ["showLabels", "labels"],
    ["showSubregions", "subregions"],
    ["showDetailGrid", "mapGrid"],
    ["showFrontline", "frontline"]
  ];

  for (const btn of document.querySelectorAll("[data-map-reset]")) {
    btn.addEventListener("click", () => {
      if (btn.dataset.mapReset === "detail") {
        Object.assign(state.detailLayers, DEFAULT_DETAIL_LAYERS);
        for (const [id, key] of detailCheckboxes) ui[id].checked = state.detailLayers[key] === true;
        state.hiddenIcons.clear();
        layerMenus.update();
        detailMap.fitRegion(true);
        detailMap.requestRedraw();
      } else {
        Object.assign(state.layers, DEFAULT_WORLD_LAYERS);
        for (const input of document.querySelectorAll("[data-world-layer]")) {
          input.checked = state.layers[input.dataset.worldLayer] === true;
        }
        state.worldHiddenIcons.clear();
        layerMenus.update();
        worldMap.fitWorld(true);
        worldMap.requestRedraw();
      }
    });
  }

  for (const input of document.querySelectorAll("[data-world-layer]")) {
    const key = input.dataset.worldLayer;
    input.checked = state.layers[key] === true;
    input.addEventListener("change", () => {
      state.layers[key] = input.checked;
      worldMap.requestRedraw();
    });
  }

  for (const [id, key] of detailCheckboxes) {
    ui[id].checked = state.detailLayers[key] === true;
    ui[id].addEventListener("change", () => {
      state.detailLayers[key] = ui[id].checked;
      detailMap.requestRedraw();
    });
  }

  // Exclusive dropdown menus + click-outside + Escape handling
  const menus = [...document.querySelectorAll("[data-layer-menu]")];
  for (const menu of menus) {
    menu.addEventListener("toggle", () => {
      if (menu.open) {
        for (const other of menus) if (other !== menu) other.open = false;
      }
    });
  }
  document.addEventListener("click", event => {
    for (const menu of menus) {
      if (menu.open && !menu.contains(event.target)) menu.open = false;
    }
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      const openMenu = menus.find(m => m.open);
      if (openMenu) {
        openMenu.open = false;
        openMenu.querySelector("summary")?.focus();
      } else if (state.selected) {
        store.closeRegion();
      }
    } else if (
      (event.key === "0" || event.key === "Home") &&
      !["INPUT", "SELECT", "TEXTAREA"].includes(document.activeElement?.tagName)
    ) {
      if (state.selected) detailMap.fitRegion(true);
      else worldMap.fitWorld(true);
    }
  });

  setupCollapsibleControls();

  // Keep Leaflet maps properly sized on any viewport/orientation change
  if (typeof ResizeObserver === "function") {
    const ro = new ResizeObserver(() => {
      if (state.selected) detailMap.invalidateSize();
      else worldMap.invalidateSize();
    });
    ro.observe(ui.worldMap);
    ro.observe(ui.detailMap);
  }

  document.addEventListener("visibilitychange", store.onVisibilityChanged);
  window.addEventListener("online", store.onVisibilityChanged);
  window.addEventListener("pageshow", e => { if (e.persisted) store.onVisibilityChanged(); });
  document.fonts?.ready.then(() => {
    worldMap.requestRedraw();
    detailMap.requestRedraw();
  }).catch(() => {});

  uiCtrl.updateSummary();
  store.refresh();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init, { once: true });
} else {
  init();
}

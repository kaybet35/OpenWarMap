/* WarAPI client with bounded concurrency, caching, shard switching, and polling. */

import { ENDPOINTS, BASE_TYPES } from "./config.js";

const validPoint = p => p && Number.isFinite(p.x) && Number.isFinite(p.y);
const abortError = () => new DOMException("Request cancelled", "AbortError");

export const DEFAULT_WORLD_LAYERS = {
  regionNames: true,
  majorLocations: true,
  minorLocations: false,
  mapGrid: false,
  casualtyHeatmap: false,
  territoryOwnership: true,
  frontline: false
};

export const DEFAULT_DETAIL_LAYERS = {
  labels: true,
  subregions: true,
  mapGrid: false,
  frontline: false
};

export function createStore(callbacks) {
  const state = {
    shard: "2",
    war: null,
    maps: [],
    regions: new Map(),
    selected: null,
    revision: 0,
    ranks: new Map(),
    layers: { ...DEFAULT_WORLD_LAYERS },
    detailLayers: { ...DEFAULT_DETAIL_LAYERS },
    worldHiddenIcons: new Set(),
    hiddenIcons: new Set()
  };

  let generation = 0;
  let selection = 0;
  let controller = new AbortController();
  let active = 0;
  let overviewPromise = null;
  let detailRecord = null;
  let overviewTimer = null;
  let detailTimer = null;
  let progressTimer = null;

  function scheduleProgressiveUpdate(gen) {
    if (progressTimer) return;
    progressTimer = setTimeout(() => {
      progressTimer = null;
      if (!isCurrent(gen)) return;
      state.revision++;
      callbacks.onDataUpdated();
    }, 120);
  }

  const queue = [];
  const responses = new Map();
  const pending = new Map();

  const isCurrent = gen => gen === generation && !controller.signal.aborted;

  function pump() {
    while (active < 6 && queue.length) {
      const task = queue.shift();
      if (!isCurrent(task.generation)) {
        task.reject(abortError());
        continue;
      }
      active++;
      task.run()
        .then(task.resolve, task.reject)
        .finally(() => { active--; pump(); });
    }
  }

  function request(path, ttl = 10000) {
    const key = state.shard + path;
    const cached = responses.get(key);
    if (cached && Date.now() - cached.time < ttl) return Promise.resolve(cached.data);

    if (pending.has(key)) {
      const idx = state.selected ? queue.findIndex(t => t.key === key) : -1;
      if (idx > 0) queue.unshift(queue.splice(idx, 1)[0]);
      return pending.get(key);
    }

    const gen = generation;
    const base = ENDPOINTS[state.shard];
    const signal = controller.signal;

    const promise = new Promise((resolve, reject) => {
      queue.push({
        key,
        generation: gen,
        resolve,
        reject,
        run: async () => {
          const reqController = new AbortController();
          const cancel = () => reqController.abort();
          signal.addEventListener("abort", cancel, { once: true });
          const timeout = setTimeout(cancel, 15000);
          try {
            const response = await fetch(base + path, { signal: reqController.signal, cache: "no-cache" });
            if (!response.ok) throw new Error("WarAPI HTTP " + response.status);
            const data = await response.json();
            if (!isCurrent(gen)) throw abortError();
            responses.set(key, { data, time: Date.now() });
            return data;
          } finally {
            clearTimeout(timeout);
            signal.removeEventListener("abort", cancel);
          }
        }
      });
      pump();
    });

    pending.set(key, promise);
    promise.finally(() => {
      if (pending.get(key) === promise) pending.delete(key);
    }).catch(() => {});
    return promise;
  }

  function ensureRegion(name) {
    if (!state.regions.has(name)) {
      state.regions.set(name, {
        name,
        static: null,
        dynamic: null,
        report: null,
        items: [],
        labels: [],
        bases: [],
        geometry: null,
        geometryKey: "",
        ownerKey: "",
        updated: 0
      });
    }
    return state.regions.get(name);
  }

  function indexRegion(region) {
    const items = new Map();
    for (const item of [...(region.dynamic?.mapItems || []), ...(region.static?.mapItems || [])]) {
      if (!validPoint(item) || !Number.isInteger(item.iconType) || item.iconType === 0) continue;
      const key = item.iconType + ":" + item.x.toFixed(5) + ":" + item.y.toFixed(5);
      if (!items.has(key)) items.set(key, item);
    }
    region.items = [...items.values()];
    region.labels = (region.static?.mapTextItems || []).filter(validPoint);
    region.bases = (region.dynamic?.mapItems || []).filter(
      item => validPoint(item) && BASE_TYPES.has(item.iconType)
    );
  }

  async function loadRegion(name, gen) {
    const region = ensureRegion(name);
    const encoded = encodeURIComponent(name);
    const jobs = [
      ["dynamic", "/worldconquest/maps/" + encoded + "/dynamic/public"],
      ["report", "/worldconquest/warReport/" + encoded]
    ];
    if (!region.static) {
      jobs.push(["static", "/worldconquest/maps/" + encoded + "/static"]);
    }

    const results = await Promise.allSettled(jobs.map(async ([kind, path]) => {
      const data = await request(path, kind === "static" ? Infinity : 10000);
      if (
        !data || typeof data !== "object" || Array.isArray(data) ||
        (kind !== "report" && (
          !Array.isArray(data.mapItems) ||
          (kind === "static" && !Array.isArray(data.mapTextItems))
        ))
      ) {
        responses.delete(state.shard + path);
        throw new Error("Invalid " + kind + " data");
      }
      if (isCurrent(gen)) region[kind] = data;
    }));

    if (!isCurrent(gen)) return false;
    indexRegion(region);
    const complete = results.every(r => r.status === "fulfilled");
    if (complete) region.updated = Date.now();
    scheduleProgressiveUpdate(gen);
    return complete;
  }

  function scheduleOverview(delay = 60000) {
    clearTimeout(overviewTimer);
    if (!document.hidden) overviewTimer = setTimeout(() => refresh(), delay);
  }

  function scheduleDetail(delay = 15000) {
    clearTimeout(detailTimer);
    if (state.selected && !document.hidden) detailTimer = setTimeout(() => refreshDetail(), delay);
  }

  function refresh() {
    if (overviewPromise) return overviewPromise;
    const gen = generation;
    clearTimeout(overviewTimer);
    callbacks.onStatus("loading", "Refreshing…");

    const run = (async () => {
      try {
        const [war, maps] = await Promise.all([
          request("/worldconquest/war"),
          request("/worldconquest/maps")
        ]);
        if (!isCurrent(gen)) return;
        if (!war || typeof war !== "object" || Array.isArray(war) || !Array.isArray(maps)) {
          responses.delete(state.shard + "/worldconquest/war");
          responses.delete(state.shard + "/worldconquest/maps");
          throw new Error("Invalid WarAPI data");
        }
        if (state.war && (state.war.warId !== war.warId || state.war.warNumber !== war.warNumber)) {
          switchShard(state.shard);
          return;
        }
        state.war = war;
        state.maps = maps.filter(name => typeof name === "string" && !/^HomeRegion[CW]$/i.test(name));
        const available = new Set(state.maps);
        for (const name of state.regions.keys()) {
          if (!available.has(name)) state.regions.delete(name);
        }
        if (state.selected && !available.has(state.selected)) closeRegion();
        callbacks.onDataUpdated();

        let loadedCount = 0;
        const totalMaps = state.maps.length;
        const results = await Promise.all(
          state.maps.map(async name => {
            const ok = await loadRegion(name, gen);
            if (isCurrent(gen)) {
              loadedCount++;
              callbacks.onStatus("loading", `Refreshing… ${loadedCount}/${totalMaps}`);
            }
            return ok;
          })
        );
        if (!isCurrent(gen)) return;
        clearTimeout(progressTimer);
        progressTimer = null;
        state.revision++;
        callbacks.onDataUpdated();

        const failed = results.filter(ok => !ok).length;
        callbacks.onStatus(
          failed ? "error" : "online",
          failed ? `Partial data · ${failed} regions` : "Live"
        );
        callbacks.onWorldRefreshed(failed);
      } catch {
        if (isCurrent(gen)) callbacks.onStatus("error", "API error · retrying");
      }
    })();

    overviewPromise = run;
    run.finally(() => {
      if (overviewPromise === run) overviewPromise = null;
      if (isCurrent(gen)) scheduleOverview();
    });
    return run;
  }

  function refreshDetail() {
    if (!state.selected) return Promise.resolve();
    if (
      detailRecord?.name === state.selected &&
      detailRecord.selection === selection &&
      detailRecord.generation === generation
    ) {
      return detailRecord.promise;
    }

    const name = state.selected;
    const gen = generation;
    const sel = selection;
    clearTimeout(detailTimer);

    const promise = (async () => {
      const complete = await loadRegion(name, gen);
      if (!isCurrent(gen) || sel !== selection) return;
      state.revision++;
      callbacks.onDataUpdated(complete ? null : "Partial data · retrying");
    })();

    const record = { name, selection: sel, generation: gen, promise };
    detailRecord = record;
    promise.finally(() => {
      if (detailRecord === record) detailRecord = null;
      if (isCurrent(gen) && sel === selection) scheduleDetail();
    });
    return promise;
  }

  function openRegion(name) {
    if (!state.maps.includes(name)) return;
    clearTimeout(detailTimer);
    selection++;
    state.selected = name;
    callbacks.onOpenRegion(name);
    refreshDetail();
  }

  function closeRegion() {
    clearTimeout(detailTimer);
    selection++;
    const hadSelection = !!state.selected;
    state.selected = null;
    if (hadSelection) callbacks.onCloseRegion();
  }

  function switchShard(value) {
    if (!ENDPOINTS[value]) return;
    controller.abort();
    generation++;
    controller = new AbortController();
    state.shard = value;
    clearTimeout(overviewTimer);
    clearTimeout(progressTimer);
    progressTimer = null;
    closeRegion();
    overviewPromise = null;
    detailRecord = null;
    responses.clear();
    pending.clear();
    state.regions.clear();
    state.maps = [];
    state.war = null;
    state.revision++;
    callbacks.onDataUpdated();
    refresh();
  }

  function onVisibilityChanged() {
    clearTimeout(overviewTimer);
    clearTimeout(detailTimer);
    if (!document.hidden) {
      refresh();
      if (state.selected) refreshDetail();
    }
  }

  return {
    state,
    refresh,
    refreshDetail,
    openRegion,
    closeRegion,
    switchShard,
    onVisibilityChanged
  };
}

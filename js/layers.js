/* Lazy-populated icon layer menus grouped into Bases, Structures, and Resources, with Solo controls. */

import { ICONS, RESOURCE_TYPES, iconName, itemFilterKey } from "./config.js";

const SPECIAL_ENTRIES = {
  victory: { label: "Victory Bases", file: "MapIconVictory.png", order: 0 },
  town: { label: "Town Bases", file: "MapIconTownBaseTier1.png", order: 1 },
  relic: { label: "Relic Bases", file: "MapIconRelicBase.png", order: 2 }
};

export function createLayerMenus({ state, worldMenu, worldList, detailMenu, detailList, onChange }) {
  const signatures = new WeakMap();

  function getGroup(key) {
    if (SPECIAL_ENTRIES[key]) return "bases";
    return RESOURCE_TYPES.has(Number(key)) ? "resources" : "structures";
  }

  function getEntryMeta(key) {
    if (SPECIAL_ENTRIES[key]) return SPECIAL_ENTRIES[key];
    const type = Number(key);
    return {
      label: iconName(type),
      file: ICONS[type]?.[1] || null,
      fallback: String(type)
    };
  }

  function isEnabled(key, isDetail) {
    return isDetail ? !state.hiddenIcons.has(key) : !state.worldHiddenIcons.has(key);
  }

  function setEnabled(key, checked, isDetail) {
    const hiddenSet = isDetail ? state.hiddenIcons : state.worldHiddenIcons;
    if (checked) hiddenSet.delete(key);
    else hiddenSet.add(key);
  }

  function sync(list, isDetail) {
    for (const group of list.querySelectorAll("[data-icon-group]")) {
      const inputs = [...group.querySelectorAll("input[data-icon-key]")];
      for (const input of inputs) input.checked = isEnabled(input.value, isDetail);
      const master = group.querySelector("input[data-icon-category]");
      const soloBtn = group.querySelector("button[data-solo-category]");
      const count = inputs.filter(i => i.checked).length;
      master.checked = inputs.length > 0 && count === inputs.length;
      master.indeterminate = count > 0 && count < inputs.length;
      master.disabled = !inputs.length;
      if (soloBtn) soloBtn.disabled = !inputs.length;
    }
  }

  function sortKeys(keys) {
    return [...keys].sort((a, b) => {
      const sa = SPECIAL_ENTRIES[a];
      const sb = SPECIAL_ENTRIES[b];
      if (sa && sb) return sa.order - sb.order;
      if (sa) return -1;
      if (sb) return 1;
      return iconName(Number(a)).localeCompare(iconName(Number(b)));
    });
  }

  function fill(list, keys, isDetail) {
    const sorted = sortKeys(keys);
    const sig = sorted.join(",") + (isDetail ? ":" + state.selected : "");
    if (signatures.get(list) === sig) {
      sync(list, isDetail);
      return;
    }
    signatures.set(list, sig);

    const fragment = document.createDocumentFragment();
    const groups = new Map();
    for (const [groupKey, title] of [
      ["bases", "Bases"],
      ["structures", "Structures"],
      ["resources", "Resources"]
    ]) {
      const group = document.createElement("div");
      group.dataset.iconGroup = groupKey;

      const headingRow = document.createElement("div");
      headingRow.className = "icon-layer-row icon-group-heading";

      const heading = document.createElement("label");
      const master = document.createElement("input");
      master.type = "checkbox";
      master.dataset.iconCategory = groupKey;
      const text = document.createElement("strong");
      text.textContent = title;
      heading.append(master, text);

      const solo = document.createElement("button");
      solo.type = "button";
      solo.className = "icon-solo-btn";
      solo.dataset.soloCategory = groupKey;
      solo.textContent = "Solo";
      solo.title = `Show only ${title}`;

      headingRow.append(heading, solo);
      group.append(headingRow);
      fragment.append(group);
      groups.set(groupKey, group);
    }

    for (const key of sorted) {
      const meta = getEntryMeta(key);
      const row = document.createElement("div");
      row.className = "icon-layer-row";

      const label = document.createElement("label");
      const input = document.createElement("input");
      input.type = "checkbox";
      input.value = key;
      input.checked = isEnabled(key, isDetail);
      input.dataset.iconKey = key;

      const preview = document.createElement("span");
      preview.className = "world-icon-layer-preview";
      const fallback = document.createElement("span");
      fallback.className = "world-icon-layer-enum";
      fallback.textContent = meta.fallback || "";
      preview.append(fallback);

      if (meta.file) {
        const image = document.createElement("img");
        image.width = 18;
        image.height = 18;
        image.alt = "";
        image.loading = "lazy";
        image.onload = () => { fallback.hidden = true; };
        image.onerror = () => { image.remove(); fallback.hidden = false; };
        image.src = "icons/" + meta.file;
        preview.prepend(image);
      }

      const text = document.createElement("span");
      text.textContent = meta.label;
      label.append(input, preview, text);

      const solo = document.createElement("button");
      solo.type = "button";
      solo.className = "icon-solo-btn";
      solo.dataset.soloKey = key;
      solo.textContent = "Solo";
      solo.title = `Show only ${meta.label}`;

      row.append(label, solo);
      groups.get(getGroup(key)).append(row);
    }

    if (!sorted.length) {
      const empty = document.createElement("span");
      empty.className = "world-icon-layer-empty";
      empty.textContent = "No map icons available.";
      fragment.append(empty);
    }

    list.replaceChildren(fragment);
    sync(list, isDetail);
  }

  function update() {
    if (worldMenu.open) {
      const keys = new Set();
      for (const region of state.regions.values()) {
        for (const item of region.items) keys.add(itemFilterKey(item));
      }
      fill(worldList, keys, false);
    }
    if (detailMenu.open) {
      const items = state.regions.get(state.selected)?.items || [];
      fill(detailList, new Set(items.map(itemFilterKey)), true);
    }
  }

  for (const [menu, isDetail] of [[worldMenu, false], [detailMenu, true]]) {
    menu.addEventListener("toggle", update);

    menu.addEventListener("change", event => {
      const input = event.target.closest("input[data-icon-key], input[data-icon-category]");
      if (!input) return;
      const list = isDetail ? detailList : worldList;
      const keys = input.dataset.iconCategory
        ? [...input.closest("[data-icon-group]").querySelectorAll("input[data-icon-key]")].map(c => c.value)
        : [input.value];
      for (const key of keys) setEnabled(key, input.checked, isDetail);
      sync(list, isDetail);
      onChange(isDetail ? "detail" : "world");
    });

    menu.addEventListener("click", event => {
      const btn = event.target.closest("button[data-solo-key], button[data-solo-category]");
      if (!btn || btn.disabled) return;
      const list = isDetail ? detailList : worldList;
      const allKeys = [...list.querySelectorAll("input[data-icon-key]")].map(c => c.value);
      const keep = btn.dataset.soloCategory
        ? new Set(
            [...btn.closest("[data-icon-group]").querySelectorAll("input[data-icon-key]")].map(c => c.value)
          )
        : new Set([btn.dataset.soloKey]);
      for (const key of allKeys) setEnabled(key, keep.has(key), isDetail);
      sync(list, isDetail);
      onChange(isDetail ? "detail" : "world");
    });
  }

  return { update };
}

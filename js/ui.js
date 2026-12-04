/* DOM summary formatting, stats updates, and region dropdown synchronization. */

import { regionDisplayName } from "./layout.js";

const numberFormatter = new Intl.NumberFormat();

export function createUI(ui, state) {
  const number = value => numberFormatter.format(Number(value || 0));
  const percent = (value, total) => (total ? (value / total) * 100 : 0).toFixed(1) + "%";
  const casualties = report => (report?.wardenCasualties || 0) + (report?.colonialCasualties || 0);

  function setText(id, value) {
    const el = ui[id];
    if (el && el.textContent !== String(value)) el.textContent = String(value);
  }

  function setStatus(type, text) {
    ui.connectionStatus.className = "status-pill is-" + type;
    setText("connectionStatus", text);
  }

  function hourly(count) {
    const war = state.war;
    const start = Number(war?.conquestStartTime || 0);
    const hours = start
      ? Math.max(0, (Number(war.conquestEndTime || Date.now()) - start) / 3600000)
      : 0;
    return hours ? number(Math.round(count / hours)) + "/hr" : "—/hr";
  }

  let regionOptionsKey = "";

  function syncView() {
    ui.regionSelect.value = state.selected || "";
    document.title = (state.selected ? regionDisplayName(state.selected) : "Foxhole war tracker") + " — OpenWarMap";
  }

  function updateRegionSelect() {
    const key = state.maps.join(",");
    if (key !== regionOptionsKey || !ui.regionSelect.options?.length) {
      regionOptionsKey = key;
      const fragment = document.createDocumentFragment();
      const overview = document.createElement("option");
      overview.value = "";
      overview.textContent = "World overview";
      fragment.append(overview);

      for (const name of [...state.maps].sort((a, b) => regionDisplayName(a).localeCompare(regionDisplayName(b)))) {
        const option = document.createElement("option");
        option.value = name;
        option.textContent = regionDisplayName(name);
        fragment.append(option);
      }
      ui.regionSelect.replaceChildren(fragment);
    }
    ui.regionSelect.disabled = !state.maps.length;
    syncView();
  }

  function updateSummary() {
    updateRegionSelect();
    const war = state.war;
    if (!war) {
      for (const id of [
        "warNumber", "warDuration", "wardenVp", "colonialVp",
        "wardenCasualties", "colonialCasualties", "totalCasualtiesSummary"
      ]) {
        setText(id, "—");
      }
      setText("warPhase", "Loading");
      setText("lastRefresh", "Updated —");
      state.ranks = new Map();
      return;
    }

    let warden = 0, colonial = 0, wardenVp = 0, colonialVp = 0, scorched = 0;
    const reports = [];
    for (const region of state.regions.values()) {
      warden += region.report?.wardenCasualties || 0;
      colonial += region.report?.colonialCasualties || 0;
      if (region.report) reports.push(region);
      for (const item of region.dynamic?.mapItems || []) {
        if (item.flags & 1) {
          if (item.teamId === "WARDENS") wardenVp++;
          if (item.teamId === "COLONIALS") colonialVp++;
          if (item.flags & 16) scorched++;
        }
      }
    }

    const total = warden + colonial;
    const required = Math.max(0, (war.requiredVictoryTowns || 0) - scorched);
    setText("warNumber", war.warNumber ? "#" + war.warNumber : "—");
    setText("wardenVp", `${wardenVp} / ${required || "—"} (${percent(wardenVp, required)})`);
    setText("colonialVp", `${colonialVp} / ${required || "—"} (${percent(colonialVp, required)})`);
    setText("wardenCasualties", `${number(warden)} (${percent(warden, total)})`);
    setText("colonialCasualties", `${number(colonial)} (${percent(colonial, total)})`);
    setText("totalCasualtiesSummary", `${number(total)} (${hourly(total)})`);
    setText(
      "warPhase",
      war.conquestEndTime
        ? "Ended " + new Date(war.conquestEndTime).toLocaleString()
        : war.resistanceStartTime
          ? "Resistance"
          : "World Conquest"
    );

    const elapsed = Math.max(
      0,
      Number(war.conquestEndTime || Date.now()) - Number(war.conquestStartTime || Date.now())
    );
    setText(
      "warDuration",
      war.conquestStartTime
        ? `${Math.floor(elapsed / 86400000)}d ${Math.floor((elapsed % 86400000) / 3600000)}h elapsed`
        : "Awaiting conquest"
    );

    state.ranks = new Map(reports.map(r => [r.name, { total: reports.length }]));
    reports
      .sort((a, b) => casualties(b.report) - casualties(a.report))
      .forEach((r, idx) => { state.ranks.get(r.name).casualties = idx + 1; });
    reports
      .sort((a, b) => (b.report.totalEnlistments || 0) - (a.report.totalEnlistments || 0))
      .forEach((r, idx) => { state.ranks.get(r.name).enlistments = idx + 1; });
  }

  function updateDetail(errorMsg = null) {
    if (!state.selected) return;
    const region = state.regions.get(state.selected);
    const report = region?.report;
    const warden = report?.wardenCasualties || 0;
    const colonial = report?.colonialCasualties || 0;
    const total = warden + colonial;

    setText("detailWardenCas", report ? `${number(warden)} (${percent(warden, total)})` : "—");
    setText("detailColonialCas", report ? `${number(colonial)} (${percent(colonial, total)})` : "—");
    setText("detailTotalCas", report ? `${number(total)} (${hourly(total)})` : "—");
    setText("detailEnlistments", report ? number(report.totalEnlistments) : "—");
    setText(
      "detailUpdated",
      errorMsg || (region?.updated ? "Updated " + new Date(region.updated).toLocaleTimeString() : "Awaiting live data")
    );
  }

  return {
    formatters: { number, percent, casualties },
    setText,
    setStatus,
    syncView,
    updateSummary,
    updateDetail
  };
}

/* Lazy icon decoding and official Foxhole faction/scorched offscreen canvas cache. */

import { FACTION_TINTS, ICONS, NON_TEAM_ICONS } from "./config.js";

const baseIcons = new Map();
const tintedIcons = new Map();
let onIconLoaded = () => {};

export function setIconLoadCallback(cb) {
  onIconLoaded = cb;
}

function loadImageByKey(cacheKey, file) {
  if (baseIcons.has(cacheKey)) return baseIcons.get(cacheKey);
  const record = { image: null };
  baseIcons.set(cacheKey, record);
  if (file) {
    const img = new Image();
    img.decoding = "async";
    img.src = "icons/" + file;
    img.decode().then(() => {
      record.image = img;
      onIconLoaded();
    }).catch(() => {});
  }
  return record;
}

function tintImage(source, cacheKey, tintHex) {
  if (!source || !tintHex) return source;
  if (tintedIcons.has(cacheKey)) return tintedIcons.get(cacheKey);

  const canvas = document.createElement("canvas");
  canvas.width = source.naturalWidth || source.width;
  canvas.height = source.naturalHeight || source.height;
  const ctx = canvas.getContext("2d");

  ctx.drawImage(source, 0, 0);
  ctx.globalCompositeOperation = "source-atop";
  ctx.fillStyle = tintHex;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.globalCompositeOperation = "multiply";
  ctx.drawImage(source, 0, 0);
  ctx.globalCompositeOperation = "destination-in";
  ctx.drawImage(source, 0, 0);

  tintedIcons.set(cacheKey, canvas);
  return canvas;
}

function resolveTintKey(type, team, flags) {
  if (flags & 16) return "SCORCHED";
  if (team !== "WARDENS" && team !== "COLONIALS") return null;
  // Matches FUN_14105b3d0: TownClaimed (0x20) always tints; otherwise require
  // bUseTeamSpecificIcon && !IsBuildSite (0x04).
  if (flags & 32) return team;
  if (NON_TEAM_ICONS.has(type) || (flags & 4)) return null;
  return team;
}

/**
 * Returns the tinted map icon matching War-Win64-Shipping.exe (FUN_14105b3d0):
 * - Scorched (flags & 16): uses MapIconScorchedTown.png for towns/bases, tinted #9E3031
 * - Build Sites (flags & 4) & non-team resources: untinted white
 * - Claimed or team-specific structures: #225582 (Warden) / #4F6C49 (Colonial)
 */
export function getTintedIcon(type, team, flags = 0) {
  const isScorched = !!(flags & 16);
  const isTownOrBase = type === 56 || type === 57 || type === 58 || type === 45 || type === 46 || type === 47;
  const file = isScorched && isTownOrBase ? "MapIconScorchedTown.png" : ICONS[type]?.[1];
  const baseKey = isScorched && isTownOrBase ? "special:scorchedTown" : "type:" + type;
  const source = loadImageByKey(baseKey, file).image;
  if (!source) return null;

  const tintKey = resolveTintKey(type, team, flags);
  if (!tintKey) return source;
  return tintImage(source, `${baseKey}:${tintKey}`, FACTION_TINTS[tintKey]);
}

/** Returns Foxhole's TownBaseBrush (MapIconVictory.png) untinted circular halo backdrop. */
export function getVictoryHalo() {
  return loadImageByKey("special:victory", "MapIconVictory.png").image;
}

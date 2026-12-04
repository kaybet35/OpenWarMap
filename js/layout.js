/* Fixed Foxhole world hex coordinates and CRS.Simple projection helpers. */

export const WORLD_WIDTH = 10242;
export const WORLD_HEIGHT = 6218;
export const MAX_NATIVE_ZOOM = 5;
export const WORLD_SCALE_DIVISOR = 2 ** MAX_NATIVE_ZOOM; // 32

export const DETAIL_WIDTH = 1024;
export const DETAIL_HEIGHT = 888;

const RAW_TILES = [
  ["Olavi's Wake", "OlavisWakeHex", 0, 4],
  ["Pari Peak", "PariPeakHex", 1, 3],
  ["Palantine Berm", "PalantineBermHex", 1, 5],
  ["The Oarbreaker Isles", "OarbreakerHex", 1, 7],
  ["Kuura Strand", "KuuraStrandHex", 2, 2],
  ["The Gutter", "GutterHex", 2, 4],
  ["Fisherman's Row", "FishermansRowHex", 2, 6],
  ["Stema Landing", "StemaLandingHex", 2, 8],
  ["Nevish Line", "NevishLineHex", 3, 3],
  ["Farranac Coast", "FarranacCoastHex", 3, 5],
  ["Westgate", "WestgateHex", 3, 7],
  ["Origin", "OriginHex", 3, 9],
  ["Callum's Cape", "CallumsCapeHex", 4, 2],
  ["Stonecradle", "StonecradleHex", 4, 4],
  ["King's Cage", "KingsCageHex", 4, 6],
  ["Sableport", "SableportHex", 4, 8],
  ["Ash Fields", "AshFieldsHex", 4, 10],
  ["Speaking Woods", "SpeakingWoodsHex", 5, 1],
  ["The Moors", "MooringCountyHex", 5, 3],
  ["The Linn of Mercy", "LinnMercyHex", 5, 5],
  ["Loch Mór", "LochMorHex", 5, 7],
  ["The Heartlands", "HeartlandsHex", 5, 9],
  ["Red River", "RedRiverHex", 5, 11],
  ["Basin Sionnach", "BasinSionnachHex", 6, 0],
  ["Reaching Trail", "ReachingTrailHex", 6, 2],
  ["Callahan's Passage", "CallahansPassageHex", 6, 4],
  ["Deadlands", "DeadLandsHex", 6, 6],
  ["Umbral Wildwood", "UmbralWildwoodHex", 6, 8],
  ["Great March", "GreatMarchHex", 6, 10],
  ["Kalokai", "KalokaiHex", 6, 12],
  ["Howl County", "HowlCountyHex", 7, 1],
  ["Viper Pit", "ViperPitHex", 7, 3],
  ["Marban Hollow", "MarbanHollow", 7, 5],
  ["The Drowned Vale", "DrownedValeHex", 7, 7],
  ["Shackled Chasm", "ShackledChasmHex", 7, 9],
  ["Acrithia", "AcrithiaHex", 7, 11],
  ["Clanshead Valley", "ClansheadValleyHex", 8, 2],
  ["Weathered Expanse", "WeatheredExpanseHex", 8, 4],
  ["The Clahstra", "ClahstraHex", 8, 6],
  ["Allod's Bight", "AllodsBightHex", 8, 8],
  ["Terminus", "TerminusHex", 8, 10],
  ["Morgen's Crossing", "MorgensCrossingHex", 9, 3],
  ["Stlican Shelf", "StlicanShelfHex", 9, 5],
  ["Endless Shore", "EndlessShoreHex", 9, 7],
  ["Reaver's Pass", "ReaversPassHex", 9, 9],
  ["Godcrofts", "GodcroftsHex", 10, 4],
  ["Tempest Island", "TempestIslandHex", 10, 6],
  ["Wresta", "WrestaHex", 10, 8],
  ["Ónyx", "OnyxHex", 10, 10],
  ["Lykos Isle", "LykosIsleHex", 11, 5],
  ["The Fingers", "TheFingersHex", 11, 7],
  ["Tyrant Foothills", "TyrantFoothillsHex", 11, 9],
  ["Piper's Enclave", "PipersEnclaveHex", 12, 8]
];

export const TILES = RAW_TILES.map(([name, mapName, col, row]) => {
  const x = 512 + col * 768;
  const y = 444 + row * 444;
  return {
    name,
    mapName,
    col,
    row,
    x,
    y,
    bounds: { x: x - 514, y: y - 446, width: 1028, height: 892 },
    polygon: [
      { x: x - 514, y },
      { x: x - 256, y: y - 446 },
      { x: x + 256, y: y - 446 },
      { x: x + 514, y },
      { x: x + 256, y: y + 446 },
      { x: x - 256, y: y + 446 }
    ]
  };
});

export const TILES_BY_NAME = new Map(TILES.map(tile => [tile.mapName, tile]));

export function regionDisplayName(mapName) {
  return TILES_BY_NAME.get(mapName)?.name || mapName.replace(/Hex$/, "");
}

export function regionImageUrl(mapName) {
  const stem = mapName
    .replace(/Hex$/i, "")
    .replace(/^DeadLands$/i, "Deadlands");
  return `img/regions/Map${stem}Hex.webp`;
}

/** Convert world pixel (wx, wy) to Leaflet L.CRS.Simple [lat, lng]. */
export function worldToLatLng(wx, wy) {
  return [-wy / WORLD_SCALE_DIVISOR, wx / WORLD_SCALE_DIVISOR];
}

/** Convert Leaflet L.CRS.Simple LatLng to world pixel {x, y}. */
export function latLngToWorld(latlng) {
  return {
    x: latlng.lng * WORLD_SCALE_DIVISOR,
    y: -latlng.lat * WORLD_SCALE_DIVISOR
  };
}

/** Convert normalized region point (0..1, 0..1) to detail-view [lat, lng]. */
export function detailToLatLng(nx, ny) {
  return [-ny * DETAIL_HEIGHT, nx * DETAIL_WIDTH];
}

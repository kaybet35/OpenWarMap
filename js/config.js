/* WarAPI endpoints, icon enums, and faction colors. */

export const ENDPOINTS = {
  "1": "https://war-service-live.foxholeservices.com/api",
  "2": "https://war-service-live-2.foxholeservices.com/api",
  "3": "https://war-service-live-3.foxholeservices.com/api",
  dev: "https://war-service-dev.foxholeservices.com/api"
};

export const ICONS = {
  5:  ["Static Base Tier 1", "MapIconStaticBase1.png", "structure"],
  6:  ["Static Base Tier 2", "MapIconStaticBase2.png", "structure"],
  7:  ["Static Base Tier 3", "MapIconStaticBase3.png", "structure"],
  8:  ["Forward Base", "MapIconForwardBase1.png", "structure"],
  11: ["Hospital", "MapIconHospital.png", "structure"],
  12: ["Garage", "MapIconVehicle.png", "structure"],
  13: ["Armory", "MapIconArmory.png", "structure"],
  15: ["Workshop", "MapIconWorkshop.png", "structure"],
  17: ["Refinery", "MapIconManufacturing.png", "structure"],
  18: ["Shipyard", "Shipyard.png", "structure"],
  19: ["Engineering Center", "MapIconTechCenter.png", "structure"],
  20: ["Salvage Field", "SalvageMapIcon.png", "resource"],
  21: ["Component Field", "MapIconComponents.png", "resource"],
  22: ["Fuel Field", "MapIconFuel.png", "resource"],
  23: ["Sulfur Field", "MapIconSulfur.png", "resource"],
  27: ["Keep", "MapIconsKeep.png", "structure"],
  28: ["Observation Tower", "MapIconObservationTower.png", "structure"],
  29: ["Fort", "MapIconFort.png", "structure"],
  32: ["Sulfur Mine", "MapIconSulfurMine.png", "resource"],
  33: ["Storage Depot", "MapIconStorageFacility.png", "structure"],
  34: ["Factory", "MapIconFactory.png", "structure"],
  35: ["Safehouse", "MapIconSafehouse.png", "structure"],
  37: ["Rocket Platform", "MapIconRocketSite.png", "structure"],
  38: ["Salvage Mine", "MapIconScrapMine.png", "resource"],
  39: ["Construction Yard", "MapIconConstructionYard.png", "structure"],
  40: ["Component Mine", "MapIconComponentMine.png", "resource"],
  45: ["Relic Base", "MapIconRelicBase.png", "structure"],
  46: ["Relic Base", "MapIconRelicBase.png", "structure"],
  47: ["Relic Base", "MapIconRelicBase.png", "structure"],
  51: ["Mass Production Factory", "MapIconMassProductionFactory.png", "structure"],
  52: ["Seaport", "MapIconSeaport.png", "structure"],
  53: ["Coastal Gun", "MapIconCoastalGun.png", "structure"],
  54: ["Font of Balor", "MapIconSoulFactory.png", "structure"],
  56: ["Town Base Tier 1", "MapIconTownBaseTier1.png", "structure"],
  57: ["Town Base Tier 2", "MapIconTownBaseTier2.png", "structure"],
  58: ["Town Base Tier 3", "MapIconTownBaseTier3.png", "structure"],
  59: ["Storm Cannon", "MapIconStormcannon.png", "structure"],
  60: ["Intelligence Center", "MapIconIntelcenter.png", "structure"],
  61: ["Coal Field", "MapIconCoal.png", "resource"],
  62: ["Oil Field", "MapIconFuel.png", "resource"],
  70: ["Rocket Target", "MapIconRocketTarget.png", "structure"],
  71: ["Rocket Ground Zero", "MapIconRocketGroundZero.png", "structure"],
  72: ["Rocket Platform With Rocket", "MapIconRocketSiteWithRocket.png", "structure"],
  75: ["Offshore Platform", "MapIconFacilityMineOilRig.png", "resource"],
  83: ["Weather Station", "MapIconWeatherStation.png", "structure"],
  84: ["Emplacement House", "MapIconMortarHouse.png", "structure"],
  88: ["Aircraft Depot", "MapIconAircraftDepot.png", "structure"],
  89: ["Aircraft Hangar", "MapIconAircraftFactory.png", "structure"],
  91: ["Aircraft Runway Tier 1", "MapIconAircraftRunwayT1.png", "structure"],
  92: ["Aircraft Runway Tier 2", "MapIconAircraftRunwayT2.png", "structure"],
  97: ["Anti-Air Gun", "MapIconAAGunAI.png", "structure"]
};

export const ENUMS = {
  0: "None", 1: "HomeTown", 2: "TownHall", 3: "Outpost", 4: "PortBase",
  5: "StaticBase1", 6: "StaticBase2", 7: "StaticBase3",
  8: "ForwardBase1", 9: "ForwardBase2", 10: "ForwardBase3",
  11: "Hospital", 12: "VehicleFactory", 13: "Armory", 14: "SupplyStation",
  15: "Workshop", 16: "ManufacturingPlant", 17: "Refinery", 18: "Shipyard",
  19: "TechCenter", 20: "SalvageField", 21: "ComponentField", 22: "FuelField",
  23: "SulfurField", 24: "WorldMapTent", 25: "TravelTent", 26: "TrainingArea",
  27: "SpecialBase", 28: "ObservationTower", 29: "Fort", 30: "TroopShip",
  31: "ScrapMine", 32: "SulfurMine", 33: "StorageFacility", 34: "Factory",
  35: "GarrisonStation", 36: "AmmoFactory", 37: "RocketSite", 38: "SalvageMine",
  39: "ConstructionYard", 40: "ComponentMine", 41: "OilWell",
  42: "OperationStorageFacility", 43: "FrontierBase", 44: "CursedFort",
  45: "RelicBase1", 46: "RelicBase2", 47: "RelicBase3",
  48: "FortBase1", 49: "FortBase2", 50: "FortBase3",
  51: "MassProductionFactory", 52: "Seaport", 53: "CoastalGun",
  54: "SoulFactory", 55: "BorderBase",
  56: "TownBase1", 57: "TownBase2", 58: "TownBase3",
  59: "LRArtillery", 60: "IntelCenter", 61: "CoalField", 62: "OilField",
  63: "ResourceTransfer1", 64: "ResourceTransfer2", 65: "ResourceTransfer3",
  66: "MaintenanceTunnel", 67: "FacilityVehicleFactory1", 68: "FacilityVehicleFactory2",
  69: "FacilityModCenter", 70: "RocketTarget", 71: "RocketGroundZero",
  72: "RocketSiteWithRocket", 73: "LargeShipBaseShip", 74: "LargeShipStorageShip",
  75: "FacilityMineOilRig", 76: "FacilityVehicleFactory3",
  77: "MapPostPublic", 78: "MapPostSquad", 79: "MapPostRegiment",
  80: "MapPostIntelligence", 81: "MapPostFacility", 82: "MapPostLogistics",
  83: "WeatherStation", 84: "MortarHouse", 85: "ResourceTransfer4",
  86: "FacilitySmallArmsFactory", 87: "FortGarrisonStation",
  88: "AircraftDepot", 89: "AircraftFactory", 90: "FortAircraftRadar",
  91: "AircraftRunwayT1", 92: "AircraftRunwayT2",
  93: "IntelGround", 94: "IntelAir", 95: "LargeShipAircraftC",
  96: "LargeShipBattleshipAircraftW", 97: "AntiAirGun", 98: "IntelArea"
};

export const RESOURCE_TYPES = new Set([20, 21, 22, 23, 31, 32, 38, 40, 41, 61, 62, 75]);
export const TOWN_BASE_TYPES = new Set([56, 57, 58]);
export const RELIC_BASE_TYPES = new Set([45, 46, 47]);
export const BASE_TYPES = new Set([45, 46, 47, 56, 57, 58]);

export function itemFilterKey(item) {
  if (item.flags & 1) return "victory";
  if (TOWN_BASE_TYPES.has(item.iconType)) return "town";
  if (RELIC_BASE_TYPES.has(item.iconType)) return "relic";
  return String(item.iconType);
}
/* Icons with bUseTeamSpecificIcon: false in MapStyle.json (never faction-tinted in-game) */
export const NON_TEAM_ICONS = new Set([13, 15, 20, 21, 22, 23, 31, 32, 38, 40, 41, 61, 62]);

/* Exact visual tokens verified from War-Win64-Shipping.exe (Ghidra) + MapStyle.json */
export const MAP_STYLE = {
  backgroundColor: "#4A4D4C",                  // GridConfig.BackgroundColor
  hexBorderColor: "rgba(61, 42, 16, 0.35)",    // HexBorderColour (#593D2A10)
  hexBorderThickness: 4.0,                     // HexBorderThickness
  subregionBorderColor: "rgba(61, 42, 16, 0.35)", // SRegionZoneWidget::OnPaint (0x3d400000, 0x3cc08d8f, 0x3bafd545, 0.35)
  subregionBorderThickness: 1.0,               // SRegionZoneWidget::OnPaint (0x3f800000 = 1.0f)
  frontlineColor: "rgba(158, 48, 49, 0.92)",   // StandardColour.Red (#9E3031)
  disabledRegionFill: "rgba(48, 51, 50, 0.50)",// DisabledRegionTint dimming for inactive hexes
  textFill: "#475D5D",                         // MapName/Major/Minor ColorAndOpacity
  textOutline: "#C5B79B",                      // OutlineSettings.OutlineColor
  textOutlineSize: 1.0,                        // OutlineSettings.OutlineSize
  mapNameFontSize: 16,                         // MapNameTextBlockStyle.Font.Size
  majorLabelFontSize: 16,                      // MajorMapMarkerTextBlockStyle.Font.Size
  minorLabelFontSize: 11,                      // MapMarkerTextBlockStyle.Font.Size
  iconBaseSize: 32,                            // SMapWidget::UpdateMapData (MapDataScale * 32.0f)
  victoryHaloRatio: 1.125,                     // TownBaseBrush: (48 * 0.75) / 32 = 1.125x
  mapDataScale: 0.6,                           // MapElementScale.MapData
  maxIconScale: 2.0,                           // MaxIconScale
  scorchedColor: "#9E3031",                    // ScorchedIconColor
  victoryRingColor: "#E77C48",                 // StandardColour.Orange
  victoryOutlineColor: "#C5B79B",
  /* GridConfig (MapStyle.json + FUN_140975d50): exact WorldExtent & 12500x12500 cells */
  worldExtentMinX: -109199.999997,
  worldExtentMinY: -94499.99999580907,
  worldExtentMaxX: 109199.999997,
  worldExtentMaxY: 94499.99999580907,
  worldExtentWidth: 218399.999994,
  worldExtentHeight: 188999.99999161814,
  gridCellSize: 12500,
  gridLineColor: "rgba(102, 73, 33, 0.16)",    // GridConfig.LineColor (sRGB-visible equivalent of linear 0.05)
  gridKeypadLineColor: "rgba(102, 73, 33, 0.09)",
  gridLineThickness: 1.25,
  gridTextColor: "rgba(0, 0, 0, 0.50)",        // GridConfig.TextColor (#7F000000)
  gridHighlightColor: "#E77C48",               // GridConfig.KeypadHighlightColor
  /* Zoom visibility thresholds mapped from MapElementVisibilityZoomThresholds */
  zoomThresholds: {
    mapNamesMax: 4.25,       // MapNames [0.1, 1.0] -> hide region names when zoomed deep
    majorLabelsMin: 3.25,    // MajorMapMarkerText [0.8, 100.0]
    minorLabelsMin: 4.0,     // MinorMapMarkerText [1.1, 100.0]
    mapGridMin: 3.75         // MapGrid [0.9, 100.0]
  }
};

/* Official FWarColorSettings default faction tints (FUN_1411174f0) + ScorchedIconColor */
export const FACTION_TINTS = {
  WARDENS: "#225582",   // linear (0x04, 0x17, 0x39) -> sRGB #225582
  COLONIALS: "#4F6C49", // linear (0x14, 0x26, 0x11) -> sRGB #4F6C49
  SCORCHED: "#9E3031"
};

/* Simplified dot colors (lighter readable fills on terrain) */
export const COLORS = {
  WARDENS: "#3b76ab",
  COLONIALS: "#64855c",
  NONE: "#c2bdb0"
};

/* Sub-region Voronoi fills from SRegionZoneWidget::OnPaint (alpha 0x4d / 255 = 0.302) */
export const OWNER_COLORS = {
  WARDENS: "rgba(34, 85, 130, 0.302)",
  COLONIALS: "rgba(79, 108, 73, 0.302)"
};

/* Official MapIconStyles[*].SortOrder from MapStyle.json */
export const ICON_SORT_ORDER = {
  17: 1, 18: 1, 19: 2, 21: 1, 23: 2, 27: 1, 28: 3, 32: 7, 33: 4, 34: 4, 35: 2,
  37: 20, 38: 5, 39: 5, 40: 6, 45: 3, 46: 3, 47: 3, 48: 4, 49: 4, 50: 4, 51: 4,
  52: 4, 53: 6, 55: 5, 56: 6, 57: 6, 58: 6, 59: 7, 60: 8, 61: 3, 62: 4, 63: 9,
  64: 9, 65: 9, 66: 6, 67: 10, 68: 10, 69: 11, 70: 21, 71: 22, 72: 20, 73: 7,
  74: 19, 75: 8, 76: 10, 83: 8, 84: 12, 85: 9, 86: 9, 87: 8, 90: 23, 95: 19,
  96: 19, 97: 6, 98: 21
};

export function iconSortOrder(item) {
  let base = ICON_SORT_ORDER[item.iconType] || 0;
  if (item.flags & 1) base += 15; // Victory towns always render above regular bases
  return base;
}

export function iconName(type) {
  return (ICONS[type]?.[0] || ENUMS[type] || "Icon " + type)
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/([A-Za-z])(\d+)/g, "$1 $2");
}

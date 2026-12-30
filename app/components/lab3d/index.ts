export { STATIONS, STATION_BY_ID, CATEGORIES } from "./types";
export type { StationId, StationMeta, PartSpec, CategoryId, Category } from "./types";

import type { Builder, StationId } from "./types";
import { buildOverview } from "./overview";
import { buildFridge } from "./fridge";
import { buildPackage } from "./package";
import { buildTransmon } from "./transmon";
import { buildResonator } from "./resonator";
import { buildTrappedIon } from "./trappedIon";
import { buildNeutralAtom } from "./neutralAtom";
import { buildPhotonic } from "./photonic";
import { buildSpinQubit } from "./spinQubit";
import { buildNvCenter } from "./nvCenter";
import { buildTopological } from "./topological";
import { buildBosonicCat } from "./bosonicCat";
import { buildInterconnect } from "./interconnect";
import { buildKnitting } from "./knitting";
import { buildNoise } from "./noise";
import { buildSurfaceCode } from "./surfaceCode";

export const BUILDERS: Record<StationId, Builder> = {
  overview: buildOverview,
  fridge: buildFridge,
  package: buildPackage,
  transmon: buildTransmon,
  resonator: buildResonator,
  trappedIon: buildTrappedIon,
  neutralAtom: buildNeutralAtom,
  photonic: buildPhotonic,
  spinQubit: buildSpinQubit,
  nvCenter: buildNvCenter,
  topological: buildTopological,
  bosonicCat: buildBosonicCat,
  interconnect: buildInterconnect,
  knitting: buildKnitting,
  noise: buildNoise,
  surfaceCode: buildSurfaceCode,
};

/**
 * Israel · Center: the areas the pipeline fetches, renders and paints (bbox: south, west, north, east; WGS84). The first
 * is the test patch. Areas of a region may overlap: export takes each tile from the area it lies deepest inside.
 */
import { defineAreas } from "../../pipeline/src/region.ts";

export default defineAreas({
  "azrieli-lab": { title: "Azrieli camera lab", bbox: [32.066, 34.783, 32.081, 34.800] },
  /** Jaffa → Yarkon Park → Ramat Gan, including the sea off the coast. */
  "tlv-core": {
    title: "Tel Aviv-Yafo · Ramat Gan",
    bbox: [32.035, 34.735, 32.108, 34.835],
  },
  /** Small test patch around Rothschild Blvd. */
  rothschild: {
    title: "Rothschild Blvd",
    bbox: [32.0605, 34.7705, 32.0675, 34.7795],
  },
});

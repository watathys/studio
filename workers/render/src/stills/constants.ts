/** Stills are rendered at half size (540 x 960) and tiled at a quarter (270 x 480) on the contact sheets. */
export const STILL_SCALE = 0.5;
export const TILE_W = 270;
export const TILE_H = 480;
/** 5 columns x 3 rows per sheet keeps each sheet around 1350 x 1440 px, which Claude reads without downscaling. */
export const SHEET_COLUMNS = 5;
export const SHEET_PER_PAGE = 15;
export const STILL_JPEG_QUALITY = 85;

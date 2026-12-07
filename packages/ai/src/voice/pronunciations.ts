/**
 * Respellings for names a TTS model is likely to misread. Keys are lowercase,
 * single words. Pass `pronunciations` to formatForTTS to add or override.
 * Hyphenated respellings stay one token, so word timings still line up.
 */
export const PRONUNCIATIONS: Readonly<Record<string, string>> = {
  michelin: "Mish-uh-lin",
  famichiki: "Fah-mee-chee-kee",
  familymart: "Family-Mart",
  konbini: "kohn-bee-nee",
  uniqlo: "Yoo-nee-kloh",
  nvidia: "En-vid-ee-uh",
  daiso: "Dy-so",
  glico: "Glee-koh",
  pocari: "Poh-kah-ree",
  donki: "Don-kee",
  ministop: "Mini-stop",
  toto: "Toe-toe",
  nanachiki: "Nah-nah-chee-kee",
  karaage: "kah-rah-ah-geh",
  onigiri: "oh-nee-gee-ree",
  kfc: "K-F-C",
  mcdonald: "Mick-Donald",
  mcdonalds: "Mick-Donalds",
};

/** Abbreviations said as full words. Matched on the whole token, case-insensitively. */
export const ABBREVIATIONS: Readonly<Record<string, string>> = {
  "vs.": "versus",
  "vs": "versus",
  "mr.": "mister",
  "mrs.": "missus",
  "ms.": "miss",
  "dr.": "doctor",
  "st.": "saint",
  "inc.": "incorporated",
  "co.": "company",
  "ltd.": "limited",
  "approx.": "approximately",
  "&": "and",
};

import type { CheckFinding } from "@lore/shared";
import { CODE_EXTENSIONS, IMAGE_EXTENSIONS } from "./limits";
import { extensionOf, textOf, type PackFile } from "./files";

/**
 * Real brands a style should not carry as artwork. Real brand names as plain lettering are allowed (a shop sign that
 * reads "Uniqlo" in a plain font), so a mention is a warning for the reviewer; a file that is evidently a logo is an
 * error. Words that are also everyday words (apple, shell, target, orange, meta...) are left out on purpose: this is a
 * tripwire for the obvious, and the vision scan and the reviewer cover the rest.
 */
export const BRAND_NAMES = [
  "nike", "adidas", "puma", "reebok", "converse", "new balance", "under armour", "north face", "patagonia",
  "coca-cola", "coca cola", "pepsi", "fanta", "red bull", "monster energy", "heineken", "budweiser", "guinness", "asahi", "kirin", "suntory",
  "mcdonald", "burger king", "kfc", "starbucks", "dunkin", "domino's", "pizza hut", "wendy's", "taco bell", "chipotle", "yoshinoya", "sukiya", "matsuya", "ichiran",
  "oreo", "doritos", "pringles", "cheetos", "kitkat", "kit kat", "snickers", "nutella", "heinz", "nestle", "kellogg", "cadbury", "pocky", "calbee",
  "disney", "pixar", "marvel", "dreamworks", "ghibli", "sanrio", "hello kitty", "pokemon", "pikachu", "nintendo", "super mario", "zelda", "playstation", "xbox", "sega", "sonic the hedgehog",
  "mickey mouse", "minnie mouse", "winnie the pooh", "batman", "superman", "spider-man", "spiderman", "star wars", "harry potter", "hogwarts", "barbie", "lego", "hasbro", "mattel", "doraemon", "naruto",
  "google", "youtube", "instagram", "facebook", "whatsapp", "tiktok", "twitter", "snapchat", "netflix", "spotify", "microsoft", "amazon", "ebay", "paypal", "uber", "airbnb", "samsung", "huawei", "sony", "panasonic", "nintendo switch", "iphone", "macbook",
  "toyota", "honda", "nissan", "mazda", "subaru", "ferrari", "lamborghini", "porsche", "tesla", "bmw", "mercedes", "audi", "volkswagen", "harley davidson",
  "gucci", "prada", "chanel", "louis vuitton", "hermes", "rolex", "cartier", "burberry", "uniqlo", "muji", "zara", "h&m", "ikea", "daiso", "don quijote", "donki", "familymart", "lawson", "7-eleven", "seven eleven", "walmart", "costco", "walgreens", "7eleven",
  "mastercard", "american express", "fedex", "dhl",
];

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const BRAND_RE = new RegExp(`(?<![a-z0-9])(${BRAND_NAMES.map(escape).join("|")})(?![a-z0-9])`, "i");
const LOGO_WORDS = /(^|[^a-z])(logo|logotype|swoosh|trademark|brandmark|wordmark|emblem|crest)([^a-z]|$)/i;

/** Brand names in free text (code strings, SVG text, the guide). Returns the first brand found, if any. */
export function brandIn(text: string): string | null {
  const m = BRAND_RE.exec(text);
  return m ? m[1]!.toLowerCase() : null;
}

/** Findings from file names, SVG text and code strings. Deterministic; the AI vision scan runs separately on the stills. */
export function scanBrandText(files: PackFile[]): CheckFinding[] {
  const out: CheckFinding[] = [];
  const seen = new Set<string>();
  const add = (f: CheckFinding) => {
    const key = `${f.level}|${f.where}|${f.message}`;
    if (!seen.has(key)) {
      seen.add(key);
      out.push(f);
    }
  };
  for (const f of files) {
    const ext = extensionOf(f.path);
    const named = brandIn(f.path.replace(/[_./-]+/g, " "));
    const logoLike = LOGO_WORDS.test(f.path);
    if (named && (logoLike || IMAGE_EXTENSIONS.has(ext) || ext === ".svg")) {
      add({
        level: logoLike || IMAGE_EXTENSIONS.has(ext) ? "error" : "warn",
        where: f.path,
        message: logoLike
          ? `The file name looks like a ${named} logo. Real brands may only appear as plain lettering, never as their logo.`
          : `A picture named after ${named}. Real brands may only appear as plain lettering; the reviewer will check it.`,
      });
    } else if (logoLike && (ext === ".svg" || IMAGE_EXTENSIONS.has(ext))) {
      add({ level: "warn", where: f.path, message: "The file name says logo. If it is a real brand's logo it will be rejected; your own invented marks are fine." });
    }
    if (ext === ".svg" || CODE_EXTENSIONS.has(ext) || ext === ".md") {
      const text = textOf(f);
      for (const line of text.split("\n")) {
        const hit = brandIn(line.replace(/<[^>]*>/g, " ").replace(/[A-Za-z]+\s*=\s*/g, " "));
        if (hit && ext !== ".md") {
          add({ level: "warn", where: f.path, message: `Mentions ${hit}. Fine as plain lettering on a sign or a label; real logos are not allowed.` });
          break;
        }
      }
    }
  }
  return out;
}

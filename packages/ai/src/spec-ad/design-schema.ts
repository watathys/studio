import { AdElementSchema, AdLookSchema, AdMomentSchema, type AdCut, type AdElement, type AdLook, type AdMoment } from "@lore/shared";
import { z } from "zod";

/** A still of the real product the designer can look at, and cut a piece out of. */
export type ProductPicture = Omit<AdCut, "box"> & { /** What is in it. */ shows: string; image: Uint8Array };

const images = AdElementSchema.options.find((o) => o.shape.kind.value === "image") as z.ZodObject<z.ZodRawShape>;
const others = AdElementSchema.options.filter((o) => o.shape.kind.value !== "image");
/** The designer names a picture by its number. Where the file is, is ours to know. */
const PictureElement = images.omit({ cut: true }).extend({ picture: z.string(), box: z.tuple([z.number(), z.number(), z.number().positive(), z.number().positive()]).describe("x, y, width, height of the piece, in pixels of the picture") });
type PictureElement = Omit<Extract<AdElement, { kind: "image" }>, "cut"> & { picture: string; box: AdCut["box"] };
export type DesignElement = Exclude<AdElement, { kind: "image" }> | PictureElement;
export type DesignMoment = Omit<AdMoment, "elements"> & { elements: DesignElement[] };

export const DesignMomentSchema = AdMomentSchema.extend({ elements: z.array(z.discriminatedUnion("kind", [...others, PictureElement] as never)).min(1).max(40) }) as unknown as z.ZodType<DesignMoment>;
export const DesignLookSchema = AdLookSchema.omit({ name: true });
export type DesignLook = Omit<AdLook, "name">;

export const pictureId = (i: number): string => `P${i + 1}`;

/** Pictures that are named but not there, or cut outside their edges. */
function pictureProblems(moment: DesignMoment, pictures: readonly Pick<AdCut, "width" | "height">[]): string[] {
  return moment.elements.flatMap((e) => {
    if (!("picture" in e)) return [];
    const p = pictures.find((_, i) => pictureId(i) === e.picture);
    if (!p) return [`"${e.id}" shows ${e.picture}, which is not one of the pictures.`];
    const [x, y, w, h] = e.box;
    return x < 0 || y < 0 || x + w > p.width + 1 || y + h > p.height + 1 ? [`"${e.id}" is cut outside ${e.picture}, which is ${p.width} by ${p.height}.`] : [];
  });
}

/** What cannot be drawn at all. Everything else is a matter of looks. */
export function brokenElements(moment: DesignMoment, pictures: readonly Pick<AdCut, "width" | "height">[], icons: readonly string[]): string[] {
  const ids = moment.elements.map((e) => e.id);
  return [
    ...ids.filter((id, i) => ids.indexOf(id) !== i).map((id) => `Two elements are called "${id}".`),
    ...moment.elements.flatMap((e) => ("name" in e && !icons.includes(e.name) ? [`There is no icon "${e.name}".`] : [])),
    ...pictureProblems(moment, pictures),
  ];
}

/** The moment as it is stored: with the file each picture is cut out of. Check it with `brokenElements` first. */
export function withFiles(moment: DesignMoment, pictures: readonly Omit<AdCut, "box">[]): AdMoment {
  const elements = moment.elements.map((e): AdElement => {
    if (!("picture" in e)) return e;
    const { picture, box, ...rest } = e;
    const file = pictures.find((_, i) => pictureId(i) === picture);
    if (!file) throw new Error(`there is no picture ${picture}`);
    const { clip, path, width, height, at } = file;
    return { ...rest, cut: { clip, path, width, height, at, box } };
  });
  return AdMomentSchema.parse({ ...moment, elements });
}

/** The other way round, for the designer to go on with: files become pictures again. */
export function withPictures(moments: readonly AdMoment[]): { moments: DesignMoment[]; pictures: Omit<AdCut, "box">[] } {
  const same = (a: Omit<AdCut, "box">, b: AdCut) => a.path === b.path && a.at === b.at;
  const cuts = moments.flatMap((m) => m.elements.flatMap((e) => (e.kind === "image" ? [e.cut] : [])));
  const pictures = cuts.filter((c, i) => cuts.findIndex((o) => same(o, c)) === i).map(({ box: _, ...file }) => file);
  const back = moments.map((m): DesignMoment => ({
    ...m,
    elements: m.elements.map((e): DesignElement => {
      if (e.kind !== "image") return e;
      const { cut, ...rest } = e;
      return { ...rest, picture: pictureId(pictures.findIndex((p) => same(p, cut))), box: cut.box };
    }),
  }));
  return { moments: back, pictures };
}

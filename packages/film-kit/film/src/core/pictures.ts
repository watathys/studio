// Pictures a film is made with: photographs, papers, a client's product. A style or a film names them once, at the top of a
// file; the player loads them all before the first frame.
const urls = new Map<string, string>();
const loaded = new Map<string, HTMLImageElement>();

/** `pictures({ mug: mugUrl })`, with `import mugUrl from './mug.webp'` */
export function pictures(list: Readonly<Record<string, string>>): void { for (const [name, url] of Object.entries(list)) urls.set(name, url); }

/** the player calls this before a film is built */
export async function loadPictures(): Promise<void> {
  await Promise.all([...urls].filter(([name]) => !loaded.has(name)).map(async ([name, url]) => {
    const img = new Image(); img.src = url;
    try { await img.decode(); } catch { throw new Error(`the picture "${name}" could not be loaded`); }
    loaded.set(name, img);
  }));
}
export function picture(name: string): HTMLImageElement {
  const img = loaded.get(name); if (!img) throw new Error(`there is no picture called "${name}": name it with pictures({ ${name}: url }) at the top of a file`);
  return img;
}

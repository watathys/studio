import type { SavedCode } from "../clients/atonom-browser";

/**
 * The reader saved in Atonom. It opens pages and writes down what they say. It cannot type or send anything, and
 * the only thing it presses is an entry in the product's own menu, signed in, because many products show every screen
 * on one address. Like the recorder it is one fixed piece of code for every client: which pages to open arrives as data.
 *
 * Started on a sign-in page with a login that works, a site sends us on to the product, and that is where it begins.
 * With no paths it opens the start page and the first few pages linked there, so there is something to choose from.
 */
export const READER_NAME = "lore-studio-reader-v3";

/** Pages opened from the start page before anything is chosen. */
export const FIRST_LINKS = 4;
export const PAGE_TEXT_CHARS = 4000;

/** Pages that could do something just by being opened: sign out, delete, order. Never opened, on any site. */
export const ACTS =
  "(^|/)(log[-_]?out[a-z]*|sign[-_]?out[a-z]*|log[-_]?off|log[-_]?in|sign[-_]?in|sign[-_]?up|register|auth|oauth|sso|delete|remove|destroy|cancel|unsubscribe|deactivate|disconnect|revoke|reset|password|checkout|cart|export|download|api(?=/.))([/_.-]|$)";
/** More of them, as a whole part of the address. On a public site these are pages to read; behind a sign-in they can be deeds. */
const DEEDS =
  "(^|/)(publish|unpublish|subscribe|upgrade|verify|confirm|accept|decline|approve|reject|activate|send|resend|archive|restore|duplicate|clone|empty|clear|trial|start-trial|buy|pay|order|refund|sync|run|impersonate)(/|$)";
/** Pages that hold people's details and say little about the product. Not opened behind a sign-in; on a public site the same words are features. */
export const PERSONAL =
  "(^|/)([a-z]+[-_])?(accounts?|billing|invoices?|payments?|orders|transactions|settings|preferences|profiles?|admin|users?|members|people|teams?|contacts|customers|clients|students|patients|employees|invites?|messages|inbox|notifications)([/_.-]|$)";
const LEGAL = "(^|/)(terms|privacy|cookies?|legal|imprint|impressum|gdpr|dpa)([/_.-]|$)";
/** Menu entries that do something, or that show people's details. Never pressed: only a name that says a place is. */
export const NEVER_PRESS =
  "\\b(log|sign) ?-?(out|off|in|up)\\b|\\b(delete|remove|clear|reset|cancel|close|new|create|add|write|compose|start|begin|record|generate|run|send|share|invite|publish|post|save|submit|confirm|accept|approve|archive|upgrade|buy|pay|order|subscribe|checkout|connect|disconnect|sync|import|export|upload|download|install|enable|disable|turn|switch|toggle|collapse|expand|hide|refresh|undo|redo|print|call|book|accounts?|profile|settings|preferences|billing|admin|users?|members|people|teams?|contacts|customers|clients|students|patients|messages|inbox|notifications)\\b|[+@]";
/** A menu has a handful of entries. A longer list is what somebody made. */
export const MAX_MENU = 12;
/** Fewer new words than this after a press is not a screen, so the page is read as usual. */
const MIN_NEW_CHARS = 40;
/** What to leave alone on one visit. */
export const skipOn = (isSignedIn: boolean): string => [ACTS, LEGAL, ...(isSignedIn ? [DEEDS, PERSONAL] : [])].join("|");

export const READER_CODE = String.raw`async (page, parameters) => {
  const start = new URL(parameters.start_url);
  const wanted = JSON.parse(parameters.paths);
  const never = new RegExp(parameters.skip, 'i');
  const acts = new RegExp(${JSON.stringify(ACTS)}, 'i');
  const mayPress = parameters.menus === 'yes';
  const neverPress = new RegExp(${JSON.stringify(NEVER_PRESS)}, 'i');
  const isClosed = (path) => acts.test(path) || never.test(path);
  const begun = Date.now();
  // The same site: the same name, one inside the other, or two under one name that nobody else can have a part of.
  const shared = /^([a-z0-9-]{1,3}\.[a-z]{2,}|(vercel|netlify|web|lovable|replit|firebaseapp|herokuapp|onrender|myshopify|wixsite|workers|pages|fly|github|gitlab|webflow|framer|notion|carrd|bubbleapps|azurewebsites|cloudfront|amazonaws)\.[a-z]+)$/;
  const isSameSite = (a, b) => {
    const [x, y] = [a, b].map((host) => host.replace(/^www\./, ''));
    const top = (host) => host.split('.').slice(-2).join('.');
    return x === y || x.endsWith('.' + y) || y.endsWith('.' + x) || (top(x) === top(y) && !shared.test(top(x)));
  };
  const settle = async () => {
    await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => {});
    await page.waitForTimeout(500);
  };
  const menus = 'nav button,aside button,header button,[role=navigation] button,[role=tablist] [role=tab],[role=menubar] [role=menuitem]';
  // Some products open a screen beside the one that was there. Then what is new on the page is what the screen says.
  const see = async (before) => page.evaluate(({ max, menus, before }) => {
    const shown = (el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 4 && r.height > 4 && s.visibility !== 'hidden' && s.display !== 'none'; };
    const say = (el) => (el.getAttribute('aria-label') || el.innerText || el.getAttribute('title') || '').replace(/\s+/g, ' ').trim().slice(0, 100);
    const unique = (list) => [...new Set(list.filter(Boolean))];
    const links = [...document.querySelectorAll('a[href]')].slice(0, 400).flatMap((el) => { try { const u = new URL(el.href, location.href); return u.origin === location.origin ? [{ path: u.pathname, name: say(el) }] : []; } catch (e) { return []; } });
    const menu = [...document.querySelectorAll(menus)].filter((el) => shown(el) && !el.closest('form,dialog,[role=dialog]')).map(say).filter((name) => name.length > 1 && name.length <= 30);
    const tidy = (el) => (el.innerText || '').replace(/[ \t]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim();
    const lines = tidy(document.body).split('\n');
    const added = before ? lines.filter((l) => !before.includes(l)).join('\n') : '';
    return {
      path: location.pathname,
      lines,
      menu: unique(menu),
      title: document.title.slice(0, 150),
      headings: unique([...document.querySelectorAll('h1,h2,h3')].filter(shown).map(say)).slice(0, 25),
      buttons: unique([...document.querySelectorAll('button,[role=button],[role=tab]')].filter(shown).map(say)).slice(0, 40),
      links: links.filter((l, i) => links.findIndex((x) => x.path === l.path) === i).slice(0, 200),
      text: (added.length >= ${MIN_NEW_CHARS} ? added : tidy(document.querySelector('main') || document.body)).slice(0, max),
    };
  }, { max: ${PAGE_TEXT_CHARS}, menus, before });

  await page.goto(start.href, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await settle();
  // Still on the sign-in page: the product may be at the front door.
  if (acts.test(new URL(page.url()).pathname)) {
    await page.goto(new URL('/', page.url()).href, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await settle();
  }
  const home = new URL(page.url());
  if (!isSameSite(home.hostname, start.hostname)) throw new Error('the site sent us to another site');
  const pages = [];
  const failed = [];
  // A menu entry counts as a page of its own: its address is where the menu is, and its name after a #.
  const entriesOf = ({ path, menu }) => (mayPress && menu.length <= ${MAX_MENU} ? menu.filter((name) => !neverPress.test(name)).map((name) => ({ path: path + '#' + name, name })) : []);
  const press = async (path) => {
    const [at, name] = [path.slice(0, path.indexOf('#')), path.slice(path.indexOf('#') + 1)];
    if (!mayPress || isClosed(at) || !name || neverPress.test(name)) return null;
    await page.goto(new URL(at, home.origin).href, { waitUntil: 'domcontentloaded', timeout: 15000 });
    await settle();
    const { menu, lines } = await see();
    if (menu.length > ${MAX_MENU} || !menu.includes(name)) return null;
    const entries = page.locator(menus);
    for (let i = 0; i < Math.min(await entries.count(), 60); i++) {
      const one = entries.nth(i);
      const isIt = await one.evaluate((el, want) => !el.closest('form,dialog,[role=dialog]') && (el.getAttribute('aria-label') || el.innerText || el.getAttribute('title') || '').replace(/\s+/g, ' ').trim().slice(0, 100) === want, name).catch(() => false);
      if (isIt && await one.isVisible().catch(() => false)) { await one.click({ timeout: 5000 }); await settle(); return lines; }
    }
    return null;
  };
  const keep = async (path, before) => {
    const now = new URL(page.url());
    if (now.origin !== home.origin || (isClosed(now.pathname) && path !== null)) { failed.push(path); return; }
    const { menu, lines, ...seen } = await see(before);
    const found = { ...seen, path: path && path.includes('#') ? path : seen.path, links: [...seen.links, ...entriesOf({ path: seen.path, menu })] };
    if (!pages.some((p) => p.path === found.path)) pages.push(found);
  };
  await keep(null);
  const first = pages[0].links.map((l) => l.path).filter((p) => !p.includes('#') && p !== pages[0].path && !isClosed(p) && !/\.[a-z0-9]{2,5}$/i.test(p)).slice(0, ${FIRST_LINKS});
  for (const path of wanted.length ? wanted : first) {
    if (Date.now() - begun > 200000) { failed.push(path); continue; }
    try {
      if (path.includes('#')) { const before = await press(path); if (before) await keep(path, before); else failed.push(path); continue; }
      const url = new URL(path, home.origin);
      if (url.origin !== home.origin || isClosed(url.pathname)) { failed.push(path); continue; }
      await page.goto(url.href, { waitUntil: 'domcontentloaded', timeout: 15000 });
      await settle();
      await keep(path);
    } catch (e) { failed.push(path); }
  }
  return { pages: JSON.stringify({ origin: home.origin, pages, failed }) };
}`;

export const READER: SavedCode = {
  name: READER_NAME,
  description: "Lore Studio: reads pages of a client's website. It only opens pages and menu entries.",
  code: READER_CODE,
  inputs: { start_url: "The page to start on.", paths: "JSON list of pages to open. An empty list opens the first few.", skip: "Pages to leave alone, as a regular expression.", menus: "yes to open the entries of the product's own menu too, or no." },
  output: { name: "pages", description: "JSON text: what the pages say." },
};

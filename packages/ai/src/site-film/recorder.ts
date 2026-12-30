/**
 * The recorder saved in Atonom. One serves every client and every video: what to do arrives as data (see steps.ts), so
 * nothing has to be written for a new video, and a model never writes code that runs on somebody's site.
 *
 * What we learned filming by hand: Atonom's own wheel steps jump, so scrolling is eased here; its pointer does not go to
 * what is pressed, so it is hidden (which only takes effect once the mouse moves) and drawn later from `events`; the
 * recording starts some seconds before the code
 * does, so a magenta screen marks the moment the clock starts.
 *
 * Change the code, change the name: the one in Atonom is only ever looked up by name.
 */
export const RECORDER_NAME = "lore-studio-recorder-v2";
export const MARKER = { rgb: [255, 0, 255], ms: 600 } as const;

export const RECORDER_CODE = String.raw`async (page, parameters) => {
  const start = new URL(parameters.start_url);
  const scenes = JSON.parse(parameters.scenes);
  const css = '*,*::before,*::after{cursor:none !important} html{scroll-behavior:auto !important;scrollbar-width:none !important} ::-webkit-scrollbar{display:none !important}';
  const settle = async () => {
    await page.waitForLoadState('domcontentloaded', { timeout: 15000 }).catch(() => {});
    await page.waitForLoadState('networkidle', { timeout: 4000 }).catch(() => {});
    await page.addStyleTag({ content: css }).catch(() => {});
    await page.evaluate(() => { for (const el of document.querySelectorAll('body *')) { const s = getComputedStyle(el); if ((s.position === 'fixed' || s.position === 'sticky') && /cookie/i.test(el.textContent || '') && (el.textContent || '').length < 1500) el.style.setProperty('display', 'none', 'important'); } }).catch(() => {});
    await page.mouse.move(640, 420).catch(() => {});
    await page.mouse.move(700, 450).catch(() => {});
    await page.evaluate(() => document.querySelectorAll('input,textarea').forEach((el) => { el.spellcheck = false; el.setAttribute('autocomplete', 'off'); })).catch(() => {});
  };
  const open = async (path) => {
    const url = new URL(path, start.origin);
    if (url.origin !== start.origin) throw new Error('that page is on another site');
    await page.goto(url.href, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await settle();
  };
  const see = async () => page.evaluate(() => {
    const shown = (el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 4 && r.height > 4 && s.visibility !== 'hidden' && s.display !== 'none'; };
    const say = (el) => (el.getAttribute('aria-label') || el.innerText || el.getAttribute('title') || '').replace(/\s+/g, ' ').trim().slice(0, 100);
    const some = (q, n) => [...document.querySelectorAll(q)].filter(shown).slice(0, n);
    const links = some('a[href]', 60).flatMap((el) => { const u = new URL(el.href, location.href); return u.origin === location.origin && say(el) ? [{ kind: 'link', name: say(el), path: u.pathname }] : []; });
    const buttons = some('button,[role=button],[role=tab]', 40).flatMap((el) => (say(el) ? [{ kind: 'button', name: say(el) }] : []));
    const fields = some('input:not([type=hidden]):not([type=password]):not([type=checkbox]):not([type=radio]),textarea', 20).flatMap((el) => { const name = el.placeholder || el.getAttribute('aria-label') || (el.labels && el.labels[0] ? el.labels[0].innerText : ''); return name ? [{ kind: 'field', name: name.trim().slice(0, 100) }] : []; });
    return { path: location.pathname, title: document.title.slice(0, 120), headings: some('h1,h2,h3', 20).map(say).filter(Boolean), controls: [...links, ...buttons, ...fields], text: document.body.innerText.replace(/\s+/g, ' ').slice(0, 1800) };
  });

  await open(start.pathname + start.search);
  const home = new URL(page.url()).origin;
  await page.waitForTimeout(1500);

  if (scenes.length === 0) {
    const pages = [await see()];
    const paths = [...new Set(pages[0].controls.flatMap((c) => (c.path && c.path !== pages[0].path && !/log-?out|sign-?out|delete/i.test(c.path) ? [c.path] : [])))].slice(0, 5);
    for (const path of paths) {
      try { await open(path); const seen = await see(); if (!pages.some((p) => p.path === seen.path)) pages.push(seen); } catch (e) { /* a page that will not open is simply not offered */ }
    }
    return { events: JSON.stringify({ pages }) };
  }

  const events = [];
  await page.evaluate(() => { const el = document.createElement('div'); el.id = 'lore-marker'; el.style.cssText = 'position:fixed;inset:0;z-index:2147483647;background:rgb(255,0,255)'; document.documentElement.appendChild(el); });
  await page.waitForTimeout(600);
  await page.evaluate(() => document.getElementById('lore-marker').remove());
  const t0 = Date.now();
  const mark = (at, scene, box) => events.push({ at, ms: Date.now() - t0, scene, box: box ? [box.x, box.y, box.width, box.height].map(Math.round) : null });
  mark('marker');

  const visible = async (locators) => {
    for (const all of locators) {
      const n = Math.min(await all.count().catch(() => 0), 8);
      for (let i = 0; i < n; i++) if (await all.nth(i).isVisible().catch(() => false)) return all.nth(i);
    }
    return null;
  };
  const control = (name) => visible([...['button', 'link', 'tab', 'menuitem'].map((role) => page.getByRole(role, { name, exact: true })), page.getByText(name, { exact: true })]);
  const field = (name) => visible([page.getByPlaceholder(name, { exact: true }), page.getByLabel(name, { exact: true })]);
  const glide = (y, ms) => page.evaluate(({ y, ms }) => new Promise((done) => {
    const from = scrollY; const to = Math.max(0, Math.min(document.documentElement.scrollHeight - innerHeight, y)); const begin = performance.now();
    if (Math.abs(to - from) < 2) return done();
    const ease = (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
    const tick = (now) => { const p = Math.min(1, (now - begin) / ms); scrollTo(0, from + (to - from) * ease(p)); if (p < 1) requestAnimationFrame(tick); else done(); };
    requestAnimationFrame(tick);
  }), { y, ms });
  const bring = async (loc) => {
    const box = await loc.boundingBox();
    if (box && (box.y < 80 || box.y + box.height > 780)) await glide(await page.evaluate(() => scrollY) + box.y - 330, 1100);
    return loc.boundingBox();
  };

  for (const scene of scenes) {
    let from = Date.now();
    mark('scene', scene.id);
    for (const [i, a] of scene.actions.entries()) {
      try {
        if (a.do === 'open') { await open(a.path); mark('open', scene.id); if (i === 0) from = Date.now(); continue; }
        const loc = a.do === 'type' ? await field(a.field) : a.do === 'scroll' ? await visible([page.getByRole('heading', { name: a.to }), page.getByText(a.to)]) : await control(a.name);
        if (!loc) { mark('missed', scene.id); continue; }
        const box = await bring(loc);
        mark(a.do, scene.id, box);
        await page.waitForTimeout(700);
        if (a.do === 'click') { await loc.click({ timeout: 8000 }); await page.waitForTimeout(500); if (new URL(page.url()).origin !== home) { mark('missed', scene.id); await page.goBack().catch(() => {}); } await settle(); }
        if (a.do === 'type') { await loc.click({ timeout: 8000 }); await loc.pressSequentially(a.text, { delay: Math.min(60, 2500 / a.text.length) }); }
      } catch (e) { mark('missed', scene.id); }
    }
    await page.waitForTimeout(Math.max(400, scene.seconds * 1000 - (Date.now() - from)));
  }
  mark('end');
  return { events: JSON.stringify({ film: events }) };
}`;

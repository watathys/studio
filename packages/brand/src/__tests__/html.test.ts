import { describe, expect, it } from "vitest";
import { decodeEntities, htmlToText, metaDescription, pageTitle, sameHostLinks } from "../text/html";

const page = `<!doctype html><html><head><title>Kazzi &amp; Co | Dirty soda</title>
<meta name="description" content="Recipe cards for dirty soda.">
<style>.x{color:red}</style><script>alert("hi")</script></head>
<body><nav><a href="/pricing">Pricing</a></nav>
<h1>Dirty soda, made easy</h1><p>Fifty recipe cards.<br>One deck &mdash; sold on Etsy.</p>
<noscript>Turn on JS</noscript><ul><li>Pour</li><li>Stir</li></ul><!-- hidden -->
<a href="/about#team">About</a> <a href="https://other.com/x">Other</a> <a href="mailto:a@b.c">mail</a></body></html>`;

describe("htmlToText", () => {
  it("keeps what a person reads, one block per line", () => {
    expect(htmlToText(page)).toBe("Dirty soda, made easy\nFifty recipe cards.\nOne deck - sold on Etsy.\nPour\nStir\nAbout Other mail");
  });
  it("drops scripts, styles, comments and nav", () => {
    const t = htmlToText(page);
    for (const gone of ["alert", "color:red", "hidden", "Turn on JS", "Pricing"]) expect(t).not.toContain(gone);
  });
});

describe("page parts", () => {
  it("reads the title and description", () => {
    expect(pageTitle(page)).toBe("Kazzi & Co | Dirty soda");
    expect(metaDescription(page)).toBe("Recipe cards for dirty soda.");
    expect(metaDescription(`<meta content='og one' property='og:description'>`)).toBe("og one");
    expect(metaDescription("<p>none</p>")).toBe("");
  });
  it("lists links that stay on the site", () => {
    const links = sameHostLinks(page, new URL("https://homesodabar.com/"));
    expect(links.map(String)).toEqual(["https://homesodabar.com/pricing", "https://homesodabar.com/about"]);
  });
  it("decodes numeric entities and leaves unknown ones", () => {
    expect(decodeEntities("&#65;&#x42; &unknown; &#0;")).toBe("AB &unknown; ");
  });
});

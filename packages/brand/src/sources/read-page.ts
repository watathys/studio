import { fetchPublicPage } from "../net/public-fetch";
import { htmlToText, pageTitle } from "../text/html";

/** The title and text of a public web page. Only addresses on the public internet, checked again at every redirect. */
export async function readPublicPage(url: string): Promise<{ url: string; title: string; text: string }> {
  const page = await fetchPublicPage(url);
  const isHtml = /html|xml/i.test(page.contentType);
  return { url: page.url, title: isHtml ? pageTitle(page.body) : "", text: isHtml ? htmlToText(page.body) : page.body };
}

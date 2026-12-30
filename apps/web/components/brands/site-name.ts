const SHORT_NAMES: Readonly<Record<string, string>> = { "pubmed.ncbi.nlm.nih.gov": "PubMed", "reddit.com": "Reddit", "youtube.com": "YouTube", "instagram.com": "Instagram", "x.com": "X" };

/** What to call the site a link goes to. */
export const siteOf = (url: string): string => {
  try {
    const host = new URL(url).hostname.replace(/^www\./, "");
    return SHORT_NAMES[host] ?? host;
  } catch {
    return "source";
  }
};

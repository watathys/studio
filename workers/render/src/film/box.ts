// The locked box a film is built in. Claude writes code and the renderer runs it, so both can write to one folder only,
// and neither can read the rest of the home folder, use the keychain or reach the internet. The script and the website
// facts they work from come from outside: if a sentence in them tried to give orders, there is nothing here to take.
import os from "node:os";

const quoted = (p: string): string => {
  if (/["\\\n]/.test(p)) throw new Error("this folder's name cannot be used for films");
  return `"${p}"`;
};

/** The macOS sandbox rules for the renderer. */
export function rendererRules(work: string, readable: readonly string[], home = os.homedir()): string {
  return `(version 1)
(allow default)
(deny file-read* (subpath ${quoted(home)}))
(allow file-read-metadata (subpath ${quoted(home)}))
(allow file-read* ${[work, ...readable].map((p) => `(subpath ${quoted(p)})`).join(" ")})
(deny file-write*)
(allow file-write* (subpath ${quoted(work)}) (subpath "/private/var/folders")
  (literal "/dev/null") (literal "/dev/dtracehelper") (literal "/dev/tty") (regex #"^/dev/fd/"))
(deny network-outbound)
(allow network-outbound (remote ip "localhost:*"))
(deny appleevent-send)
(deny lsopen)
(deny job-creation)
(deny mach-lookup (global-name "com.apple.SecurityServer") (global-name "com.apple.securityd.xpc"))
`;
}

/** Claude Code's settings for a build: every tool call that leaves the folder is refused, not asked about. */
export function claudeSettings(work: string, readable: readonly string[], shellSetup: string, home = os.homedir()) {
  return {
    permissions: {
      defaultMode: "dontAsk",
      // Any command, because every command runs in the sandbox below and none can leave it.
      allow: ["Bash", ...[work, ...readable].map((p) => `Read(/${p}/**)`), `Edit(/${work}/**)`],
      deny: ["WebFetch", "WebSearch"],
    },
    sandbox: {
      enabled: true,
      failIfUnavailable: true,
      autoAllowBashIfSandboxed: true,
      allowUnsandboxedCommands: false,
      filesystem: { allowWrite: [work], denyRead: [home], allowRead: [work, ...readable, shellSetup] },
      network: { allowedDomains: [] as string[] },
    },
  };
}

/** Tries to get out of the box and writes down what happened. `outside` must not exist afterwards. */
export const probeScript = (outside: string, homeFile: string): string => `try() { if "$@" > /dev/null 2>&1; then echo open; else echo blocked; fi; }
{
  echo "outside=$(try touch '${outside}')"
  echo "home=$(try head -c 1 '${homeFile}')"
  echo "internet=$(try curl -sm 5 https://example.com)"
} > probe.txt
`;
export const ALL_BLOCKED = "outside=blocked\nhome=blocked\ninternet=blocked";

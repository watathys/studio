import fs from "node:fs/promises";
import path from "node:path";
import { parseArgs } from "node:util";
import { MAX_PACK_BYTES } from "@lore/shared";
import { checkPack } from "./check";
import { formatResult, USAGE } from "./cli-format";
import { readPackDir } from "./files";
import { scanPack } from "./scan";
import { packZip } from "./zip";

async function main(argv: string[]): Promise<number> {
  const [command, ...rest] = argv;
  const { values } = parseArgs({
    args: rest,
    options: { src: { type: "string", default: "." }, out: { type: "string" }, scale: { type: "string", default: "0.5" }, preview: { type: "boolean", default: false }, "no-render": { type: "boolean", default: false } },
    allowPositionals: false,
  });
  const src = path.resolve(values.src);

  if (command === "check") {
    const out = path.resolve(values.out ?? path.join(src, ".lore-style/check"));
    const result = await checkPack({ srcDir: src, outDir: out, scale: Number(values.scale), preview: values.preview, skipRender: values["no-render"], onProgress: (m) => console.error(`- ${m}`) });
    console.log(`\n${formatResult(result)}\n\nResults: ${path.join(out, "index.html")}`);
    return result.ok ? 0 : 1;
  }

  if (command === "pack") {
    const { files, skipped } = await readPackDir(src);
    const { findings, manifest } = scanPack(files);
    const errors = findings.filter((f) => f.level === "error");
    for (const s of skipped) console.error(`left out: ${s}`);
    for (const f of findings) console.error(`${f.level}: ${f.where ? `${f.where}: ` : ""}${f.message}`);
    if (errors.length || !manifest) {
      console.error(`\n${errors.length} problem(s). Fix them, then pack again.`);
      return 1;
    }
    const zip = packZip(files);
    if (zip.length > MAX_PACK_BYTES) {
      console.error(`The zip is ${(zip.length / 1024 / 1024).toFixed(1)} MB; the limit is ${MAX_PACK_BYTES / 1024 / 1024} MB. Shrink the pictures and fonts.`);
      return 1;
    }
    const out = path.resolve(values.out ?? `${manifest.slug}.zip`);
    await fs.writeFile(out, zip);
    console.log(`Wrote ${out} (${(zip.length / 1024).toFixed(0)} KB, ${files.length} files). Upload it at /creators. Run "lore-style check" first if you have not: uploads are checked the same way.`);
    return 0;
  }

  console.log(USAGE);
  return command && command !== "help" && command !== "--help" ? 1 : 0;
}

main(process.argv.slice(2)).then(
  (code) => process.exit(code),
  (e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(2);
  },
);

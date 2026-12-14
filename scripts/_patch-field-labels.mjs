import fs from "fs";

const files = [
  "src/app/poolsUi/create.ts",
  "src/app/poolsUi/ruleEditor.ts",
  "src/app/poolsUi/bridgeLogUi.ts",
];

for (const f of files) {
  let s = fs.readFileSync(f, "utf8");
  if (!s.includes("appendFieldLabel")) {
    const lines = s.split(/\r?\n/);
    let lastImport = 0;
    for (let i = 0; i < lines.length; i++) {
      if (/^import /.test(lines[i])) lastImport = i;
    }
    lines.splice(
      lastImport + 1,
      0,
      "import { appendFieldLabel } from '../../ui/labelSpan'",
    );
    s = lines.join("\n");
  }
  s = s.replace(
    /(\w+)\.innerHTML = '<span>([^']+)<\/span>'/g,
    (_m, el, text) => `appendFieldLabel(${el}, '${text}')`,
  );
  fs.writeFileSync(f, s);
  console.log("patched", f);
}

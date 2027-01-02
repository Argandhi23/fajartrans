import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const ts = require("typescript");

const rootDir = process.cwd();
const outDir = path.join(rootDir, ".test-dist");

fs.rmSync(outDir, { recursive: true, force: true });

const filesToCompile = [
  path.join(rootDir, "src", "types", "index.ts"),
  path.join(rootDir, "src", "lib", "vehicle-photo.ts"),
  path.join(rootDir, "src", "lib", "data.ts"),
  path.join(rootDir, "src", "lib", "public-catalog.ts"),
  ...fs
    .readdirSync(path.join(rootDir, "src", "lib", "admin"))
    .filter((f) => f.endsWith(".ts") && f !== "invoice-pdf.ts" && f !== "http.ts")
    .map((f) => path.join(rootDir, "src", "lib", "admin", f)),
  path.join(rootDir, "tests", "admin.test.ts"),
];

const compilerOptions = {
  target: ts.ScriptTarget.ES2022,
  module: ts.ModuleKind.CommonJS,
  moduleResolution: ts.ModuleResolutionKind.Node10,
  strict: true,
  esModuleInterop: true,
  skipLibCheck: true,
  outDir,
  rootDir,
};

const program = ts.createProgram(filesToCompile, compilerOptions);
const emitResult = program.emit();
const diagnostics = ts
  .getPreEmitDiagnostics(program)
  .concat(emitResult.diagnostics);

if (diagnostics.length > 0) {
  for (const d of diagnostics) {
    const msg = ts.flattenDiagnosticMessageText(d.messageText, "\n");
    if (d.file && d.start !== undefined) {
      const { line, character } = d.file.getLineAndCharacterOfPosition(d.start);
      console.error(`${d.file.fileName} (${line + 1},${character + 1}): ${msg}`);
    } else {
      console.error(msg);
    }
  }
  fs.rmSync(outDir, { recursive: true, force: true });
  process.exit(1);
}

const testFile = path.join(outDir, "tests", "admin.test.js");
const runResult = spawnSync(process.execPath, ["--test", testFile], {
  stdio: "inherit",
});

fs.rmSync(outDir, { recursive: true, force: true });
process.exit(runResult.status ?? 1);

// Copies the backend's shared types into src/lib/types.ts. Run `pnpm types:sync` after changing packages/shared-types.
import { readFileSync, writeFileSync } from "node:fs";
const from = (f) => readFileSync(new URL(`../../../packages/shared-types/src/${f}`, import.meta.url), "utf8");
const head = `// Copied from packages/shared-types. Don't edit here: run \`pnpm types:sync\` in apps/mobile.\n\n`;
const index = from("index.ts").split("\n").filter((l) => !l.startsWith("export * from")).join("\n");
writeFileSync(new URL("../src/lib/types.ts", import.meta.url), `${head}${index.trimEnd()}\n\n${from("crm.ts")}`);

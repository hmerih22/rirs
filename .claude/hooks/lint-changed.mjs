// PostToolUse (Edit, Write): po urejanju datoteke zažene ESLint --fix samo zanjo.
// V backendu ESLint vključuje Prettier, zato datoteko tudi formatira.
// Napake, ki jih ESLint ne popravi sam, vrne agentu (izhod 2), da jih popravi.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// koren repozitorija: dve mapi nad to skripto (.claude/hooks → koren)
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");

// Claude Code pošlje podatke o urejanju na standardni vhod kot JSON
const input = JSON.parse(readFileSync(0, "utf8") || "{}");
const file = input.tool_input?.file_path;

// samo izvorna koda; Markdown, JSON ipd. preskoči
if (!file || !/\.(ts|tsx|js|mjs)$/.test(file)) process.exit(0);

const abs = path.resolve(root, file);
const rel = path.relative(root, abs).split(path.sep).join("/");

// samo datoteke v backend/ ali frontend/, brez ustvarjene kode
const app = ["backend", "frontend"].find((a) => rel.startsWith(`${a}/`));
if (!app || /\/(node_modules|generated|dist|\.next)\//.test(rel)) process.exit(0);

const cwd = path.join(root, app);
const eslint = path.join(cwd, "node_modules", "eslint", "bin", "eslint.js");
if (!existsSync(eslint)) {
  process.stderr.write(`Hook: ESLint v ${app}/ ni nameščen, poženi npm ci.\n`);
  process.exit(0);
}

const result = spawnSync(process.execPath, [eslint, "--fix", path.relative(cwd, abs)], {
  cwd,
  encoding: "utf8",
});

// izhod 2: Claude Code pokaže sporočilo agentu, ki mora napake popraviti
if (result.status !== 0) {
  process.stderr.write(
    `ESLint je v ${rel} našel napake, ki jih ni popravil sam:\n${result.stdout}${result.stderr}`,
  );
  process.exit(2);
}
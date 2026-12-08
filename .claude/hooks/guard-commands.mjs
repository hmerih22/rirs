// PreToolUse (Bash, PowerShell): zavrne nevarne ukaze, preden se izvedejo.
// Izhod 2 ukaz blokira, sporočilo na stderr dobi agent.
import { readFileSync } from "node:fs";

const input = JSON.parse(readFileSync(0, "utf8") || "{}");
const command = String(input.tool_input?.command ?? "");

// [vzorec, opis]: vzorci ujamejo tudi drugačne zapise istega ukaza
const rules = [
  [/\brm\s+-[a-z]*(r[a-z]*f|f[a-z]*r)\b/i, "rm -rf (rekurzivno brisanje)"],
  [/\brm\b(?=.*\s-r\b|.*--recursive)(?=.*\s-f\b|.*--force)/, "rm -r -f"],
  [/\bRemove-Item\b(?=.*-Recurse)(?=.*-Force)/i, "Remove-Item -Recurse -Force"],
  [/\bgit\s+push\b.*(\s--force\b|\s--force-with-lease\b|\s-f\b|\s\+\S)/, "git push --force"],
  [/\bgit\s+reset\s+--hard\b/, "git reset --hard"],
  [/\bgit\s+clean\s+-[a-z]*f/i, "git clean -f"],
  [/(^|[\s'"=/\\])\.env(\.(?!example\b)[\w-]+)?(?=$|[\s'";|&)])/, "dostop do datoteke .env"],
  [/\.(pem|key)\b|id_rsa|id_ed25519/, "dostop do zasebnih ključev"],
];

for (const [pattern, name] of rules) {
  if (pattern.test(command)) {
    process.stderr.write(
      `Ukaz je blokiran (${name}). Varnostne omejitve so opisane v AGENTS.md. ` +
        "Če je ukaz res potreben, ga mora uporabnik zagnati sam.\n",
    );
    process.exit(2);
  }
}
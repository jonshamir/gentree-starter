// Validates content/family.json: schema, references, and media files on disk.
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { familyDataSchema } from "../shared/family/schema";
import { validateFamily } from "../shared/family/validate";
import type { ContentIssue } from "../shared/family/types";

const content = fileURLToPath(new URL("../content/", import.meta.url));
const raw = JSON.parse(readFileSync(`${content}family.json`, "utf8"));

const parsed = familyDataSchema.safeParse(raw);
if (!parsed.success) {
  for (const i of parsed.error.issues) {
    console.error(`error   ${i.path.join(".")}: ${i.message}`);
  }
  process.exit(1);
}

const data = parsed.data;
const issues: ContentIssue[] = validateFamily(data);
for (const [id, m] of Object.entries(data.media)) {
  if (!existsSync(`${content}media/${m.file}`)) {
    issues.push({
      severity: "error",
      path: `media.${id}.file`,
      message: `content/media/${m.file} does not exist`,
    });
  }
}

for (const i of issues)
  console.log(`${i.severity.padEnd(7)} ${i.path}: ${i.message}`);
const errors = issues.filter((i) => i.severity === "error").length;
console.log(`${errors} errors, ${issues.length - errors} warnings`);
process.exit(errors > 0 ? 1 : 0);

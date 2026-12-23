import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { familyDataSchema } from "../shared/family/schema";
import { validateFamily } from "../shared/family/validate";

const content = fileURLToPath(new URL("../content/", import.meta.url));

describe("content/family.json", () => {
  it("passes the schema and has no validation errors", () => {
    const raw = JSON.parse(readFileSync(`${content}family.json`, "utf8"));
    const data = familyDataSchema.parse(raw);
    expect(validateFamily(data).filter((i) => i.severity === "error")).toEqual(
      [],
    );
    for (const m of Object.values(data.media)) {
      expect(existsSync(`${content}media/${m.file}`), m.file).toBe(true);
    }
  });
});

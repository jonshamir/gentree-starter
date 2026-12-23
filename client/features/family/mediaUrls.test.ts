import { describe, expect, it } from "vitest";
import type { Media } from "@shared/family/types";
import { mediaUrlsFromFiles } from "./mediaUrls";

const media = (file: string) => ({ file }) as Media;

describe("mediaUrlsFromFiles", () => {
  it("matches a media file to its glob path by basename", () => {
    expect(
      mediaUrlsFromFiles(
        { m1: media("a b.jpg") },
        { "../../../content/media/a b.jpg": "/@fs/x/a b.jpg" },
      ),
    ).toEqual({ m1: "/@fs/x/a b.jpg" });
  });

  it("leaves out media whose file is not found", () => {
    expect(
      mediaUrlsFromFiles(
        { m1: media("a.jpg"), m2: media("missing.jpg") },
        { "../../../content/media/a.jpg": "/a.jpg" },
      ),
    ).toEqual({ m1: "/a.jpg" });
  });
});

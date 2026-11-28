import { describe, expect, it } from "vitest";
import { outputName, targetSize, uniqueNames } from "./files";

describe("files", () => {
  it("names outputs after the original", () => {
    expect(outputName("Holiday.Photo.JPG", "webp")).toBe("Holiday.Photo.webp");
    expect(outputName("scan", "jpeg")).toBe("scan.jpg");
  });
  it("numbers duplicate names", () => {
    expect(uniqueNames(["a.webp", "a.webp", "b.png", "a.webp"])).toEqual([
      "a.webp",
      "a-2.webp",
      "b.png",
      "a-3.webp",
    ]);
  });
  it("keeps the aspect ratio and never enlarges", () => {
    expect(targetSize(1600, 1067, { maxWidth: 800, maxHeight: null })).toEqual({
      width: 800,
      height: 534,
    });
    expect(targetSize(1600, 1067, { maxWidth: 1200, maxHeight: 400 })).toEqual({
      width: 600,
      height: 400,
    });
    expect(targetSize(100, 50, { maxWidth: 800, maxHeight: 800 })).toEqual({
      width: 100,
      height: 50,
    });
  });
});

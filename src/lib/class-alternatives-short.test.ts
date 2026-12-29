import { describe, expect, it } from "vitest";
import { shortJanName } from "@/lib/jan-name";

describe("shortJanName", () => {
  it("drops gastro-resistant and pharmacopeia filler words", () => {
    expect(shortJanName("Pantoprazole Gastro Resistant Tablets IP 40 mg")).toBe("Pantoprazole Tablets 40 mg");
    expect(shortJanName("Omeprazole Gastro-resistant Capsules IP 20 mg")).toBe("Omeprazole Capsules 20 mg");
    expect(shortJanName("Pantoprazole Gastro-Resistance Tablets IP 20mg")).toBe("Pantoprazole Tablets 20mg");
  });

  it("leaves already short names alone", () => {
    expect(shortJanName("Ilaprazole Tablets 10mg")).toBe("Ilaprazole Tablets 10mg");
    expect(shortJanName("Dexlansoprazole MR Capsules 60mg")).toBe("Dexlansoprazole MR Capsules 60mg");
  });
});

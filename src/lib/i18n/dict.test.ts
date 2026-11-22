import { describe, expect, it } from "vitest";
import { DICTS, translateDbError } from "./dict";

/** Senarai semua kunci (bersarang) supaya BM dan EN sentiasa lengkap. */
function keys(o: object, prefix = ""): string[] {
  return Object.entries(o).flatMap(([k, v]) =>
    v && typeof v === "object" && !Array.isArray(v) ? keys(v, `${prefix}${k}.`) : [`${prefix}${k}`],
  );
}

describe("kamus", () => {
  it("BM dan EN ada kunci yang sama", () => {
    expect(keys(DICTS.en).sort()).toEqual(keys(DICTS.ms).sort());
  });
});

describe("translateDbError", () => {
  it("terjemah mesej dari DB ke English", () => {
    expect(translateDbError("Tarikh itu sudah penuh. Sila pilih tarikh lain.", "en")).toBe(
      "That date is fully booked. Please choose another date.",
    );
    expect(translateDbError("Sila pilih tarikh sekurang-kurangnya 3 hari dari hari ini.", "en")).toBe(
      "Please choose a date at least 3 days from today.",
    );
  });
  it("BM kekal sama, mesej tak dikenali kekal sama", () => {
    expect(translateDbError("Sila isi nama.", "ms")).toBe("Sila isi nama.");
    expect(translateDbError("Something else", "en")).toBe("Something else");
  });
});

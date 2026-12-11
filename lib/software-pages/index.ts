import type { SoftwarePage } from "./types.ts";
import iso9001 from "./iso-9001-software.ts";
import iatf16949 from "./iatf-16949-software.ts";
import iso13485 from "./iso-13485-software.ts";
import smallManufacturers from "./qms-software-for-small-manufacturers.ts";
import vsSpreadsheets from "./qms-software-vs-spreadsheets.ts";

export type { SoftwarePage } from "./types.ts";

/** Software landing pages, in the order the /software/ hub lists them. */
export const SOFTWARE_PAGES: SoftwarePage[] = [iso9001, iatf16949, iso13485, smallManufacturers, vsSpreadsheets];

export function getSoftwarePage(slug: string): SoftwarePage | undefined {
  return SOFTWARE_PAGES.find((p) => p.slug === slug);
}

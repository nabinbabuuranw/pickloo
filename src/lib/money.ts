/**
 * Money is stored and calculated as integer paisa (1 NPR = 100 paisa)
 * everywhere internally. Formatting happens only at the display layer.
 */

export function nprToPaisa(npr: number): number {
  if (!Number.isFinite(npr) || npr < 0) {
    throw new Error(`Invalid NPR amount: ${npr}`);
  }
  return Math.round(npr * 100);
}

export function formatNpr(paisa: number): string {
  if (!Number.isInteger(paisa)) {
    throw new Error(`Paisa amount must be an integer, got: ${paisa}`);
  }
  const sign = paisa < 0 ? "-" : "";
  const abs = Math.abs(paisa);
  const rupees = Math.floor(abs / 100);
  const remainder = abs % 100;
  const grouped = rupees.toLocaleString("en-IN");
  if (remainder === 0) {
    return `${sign}Rs. ${grouped}`;
  }
  return `${sign}Rs. ${grouped}.${String(remainder).padStart(2, "0")}`;
}

export function discountPercent(pricePaisa: number, originalPaisa: number): number | null {
  if (originalPaisa <= 0 || pricePaisa >= originalPaisa) return null;
  return Math.round(((originalPaisa - pricePaisa) / originalPaisa) * 100);
}

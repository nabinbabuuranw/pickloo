/**
 * Remove phone numbers, emails and card-like digit runs before chat text
 * leaves our server (provider call + ai_gaps storage). The raw message is
 * used only for the server-side order lookup, never sent onward.
 */
export function redactSupportText(text: string): string {
  return text
    .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, "[email]")
    // Card-like: 13-19 digits, optionally grouped by spaces/dashes.
    .replace(/\b(?:\d[ -]?){12,18}\d\b/g, "[card]")
    .replace(/(\+?977)?[\s-]?(97|98)\d{2}[\s-]?\d{3}[\s-]?\d{3}/g, "[phone]")
    .replace(/\b\d{10}\b/g, "[phone]");
}

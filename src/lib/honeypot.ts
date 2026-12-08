/** Field name bots like to fill. No real field on the site uses it. */
export const HONEYPOT_NAME = "website";

/** True when the decoy field of this form (or this input) has been filled. */
export function isHoneypotFilled(target: HTMLFormElement | HTMLInputElement | null | undefined): boolean {
  if (!target) return false;
  if (target instanceof HTMLInputElement) return target.value.trim() !== "";
  const field = target.elements.namedItem(HONEYPOT_NAME);
  return field instanceof HTMLInputElement && field.value.trim() !== "";
}

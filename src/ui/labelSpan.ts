/** Trusted static field caption — no HTML parsing. */
export function appendFieldLabel(parent: HTMLElement, text: string): void {
  const span = document.createElement("span");
  span.textContent = text;
  parent.append(span);
}

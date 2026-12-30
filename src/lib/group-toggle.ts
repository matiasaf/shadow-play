// Reveal matches when the filter changes. Sorting or revisiting a tab keeps manual toggles.
export function updateGroup(group: HTMLElement, count: number, filter: string) {
  const button = group.querySelector<HTMLButtonElement>(':scope > .group-toggle');
  if (!button) return;
  const label = button.querySelector('span')!;
  label.textContent = `${count} ${count === 1 ? label.dataset.one : label.dataset.many}`;
  if (button.dataset.filter !== filter) {
    button.dataset.filter = filter;
    button.ariaExpanded = String(Boolean(filter) && count > 0);
  }
}

// CSS can't size a heading by its longest word, so the build measures it: widths in em of the
// uppercase letters at weight 900, the wider of Playfair Display and Source Serif 4.
const WIDTHS: Record<string, number> = {
  A: 0.71, B: 0.7, C: 0.72, D: 0.81, E: 0.65, F: 0.61, G: 0.76, H: 0.83, I: 0.4, J: 0.39,
  K: 0.75, L: 0.63, M: 0.96, N: 0.76, O: 0.83, P: 0.68, Q: 0.83, R: 0.72, S: 0.61, T: 0.7,
  U: 0.76, V: 0.71, W: 1.02, X: 0.73, Y: 0.67, Z: 0.61, '.': 0.31, '-': 0.47, "'": 0.22,
};
const DIGIT = 0.68;
const OTHER = 0.85;

/** Width in em of the longest word of an uppercase title, with a little room to spare. */
export function longestWordEm(title: string): number {
  const words = title
    .toUpperCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .split(/\s+|(?<=-)/); // a line can also break after a hyphen
  const widths = words.map((word) =>
    [...word].reduce((sum, char) => sum + (WIDTHS[char] ?? (/\d/.test(char) ? DIGIT : OTHER)), 0)
  );
  return Number((Math.max(...widths) * 1.02).toFixed(2));
}

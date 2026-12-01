/** Block colours, picked to sit with the app's greens and read well with light text. */
const COLORS = ['#3f6f5a', '#28666e', '#6d4f6d', '#7a6034', '#45608a', '#86495a', '#55703f', '#5e5390']

export function chordColor(index: number): string {
  return COLORS[((index % COLORS.length) + COLORS.length) % COLORS.length]
}

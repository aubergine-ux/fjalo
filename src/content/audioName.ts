/**
 * File name (without extension) for an item's audio. Dots and dashes are not safe in
 * Android resource names, so `sq.s.greet-014` becomes `sq_s_greet_014` and its Gheg
 * variant `sq_s_greet_014__gheg`.
 */
export function audioName(key: string): string {
  return key.replace(/\.gheg$/, '__gheg').replace(/[.\-]/g, '_');
}

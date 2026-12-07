// What an r16f texture holds for each float: 11 significant bits, rounded to
// nearest (the rounding WebGL2 does when it converts a Float32Array upload).

export function toHalf(x: number): number {
  if (x === 0 || !Number.isFinite(x)) return x;
  const e = Math.max(Math.floor(Math.log2(Math.abs(x))), -14);
  const step = 2 ** (e - 10);
  return Math.round(x / step) * step;
}

export function halfRounded(data: Float32Array): Float32Array {
  return data.map(toHalf);
}

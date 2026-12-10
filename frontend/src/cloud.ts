export const cloudCount = 52_800;
export const cloudName = 'Alpine Ridge';

function noise(x: number, y: number) {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

function terrain(x: number, z: number) {
  const ridge = z - 0.16 * Math.sin(x * 5) + x * 0.22;
  const peak = 2.4 * Math.exp(-((x + 0.18) ** 2 * 2.4 + ridge ** 2 * 12));
  const spur = 1.45 * Math.exp(-((x - 0.48) ** 2 * 9 + (z + 0.20) ** 2 * 13));
  const foothill = 0.65 * Math.exp(-((x + 0.55) ** 2 * 10 + (z - 0.42) ** 2 * 12));
  const detail = Math.sin(x * 27 + z * 20) * 0.08 + Math.cos(z * 39 - x * 10) * 0.06
    + Math.sin(x * 58 + z * 45) * 0.035 + Math.cos(z * 100 + x * 65) * 0.022;
  const falloff = Math.max(0, 1 - (x * x + z * z) * 0.54);
  return (peak + spur + foothill + detail) * falloff;
}

export function createCloud() {
  const positions = new Float32Array(cloudCount * 3);
  const colors = new Float32Array(cloudCount * 3);
  let i = 0;
  for (let n = 0; i < positions.length; n++) {
    const x = noise(n, 1.1) * 2 - 1;
    const z = noise(n, 5.3) * 2 - 1;
    if (x * x + z * z > 0.99 + 0.09 * Math.sin(Math.atan2(z, x) * 5)) continue;
    const height = terrain(x, z);
    const shade = Math.min(1, Math.max(0, height / 1.9));
    const brightness = 0.68 + noise(n, 9.4) * 0.32;
    positions.set([x * 4.75, 0.18 + height * 1.23, z * 3.35], i);
    colors.set([
      (0.085 + shade * 0.37) * brightness,
      (0.26 + shade * 0.70) * brightness,
      (0.86 + shade * 0.13) * brightness,
    ], i);
    i += 3;
  }
  return { positions, colors };
}

/** Normalize one supported CSS colour value to a six-digit uppercase HEX value. */
export function normalizeColourValue(value: string): string | null {
  const input = value.trim();
  const hex = input.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (hex) {
    const digits =
      hex[1].length === 3
        ? hex[1]
            .split('')
            .map((digit) => digit + digit)
            .join('')
        : hex[1];
    return `#${digits.toUpperCase()}`;
  }

  const rgb = input.match(/^rgb\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*\)$/i);
  if (rgb) {
    const channels = rgb.slice(1).map(Number);
    if (channels.some((channel) => channel < 0 || channel > 255)) return null;
    return `#${channels
      .map((channel) => channel.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()}`;
  }

  const hsl = input.match(
    /^hsl\(\s*(-?\d+(?:\.\d+)?)\s*,\s*(\d+(?:\.\d+)?)%\s*,\s*(\d+(?:\.\d+)?)%\s*\)$/i
  );
  if (hsl) {
    const hue = ((Number(hsl[1]) % 360) + 360) % 360;
    const saturation = Number(hsl[2]) / 100;
    const lightness = Number(hsl[3]) / 100;
    if (saturation > 1 || lightness > 1) return null;
    const chroma = (1 - Math.abs(2 * lightness - 1)) * saturation;
    const segment = hue / 60;
    const intermediate = chroma * (1 - Math.abs((segment % 2) - 1));
    const match =
      segment < 1
        ? [chroma, intermediate, 0]
        : segment < 2
          ? [intermediate, chroma, 0]
          : segment < 3
            ? [0, chroma, intermediate]
            : segment < 4
              ? [0, intermediate, chroma]
              : segment < 5
                ? [intermediate, 0, chroma]
                : [chroma, 0, intermediate];
    const offset = lightness - chroma / 2;
    return `#${match
      .map((channel) =>
        Math.round((channel + offset) * 255)
          .toString(16)
          .padStart(2, '0')
      )
      .join('')
      .toUpperCase()}`;
  }
  return null;
}

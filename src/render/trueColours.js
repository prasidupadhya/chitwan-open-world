let honest;

/**
 * Do we see the colours of a canvas when we read it? A few browsers that protect your privacy (LibreWolf, Tor) hand out noise,
 * also for a picture on the graphics card. Others change them by a step or two: that does no harm to a picture.
 */
export function trueColours() {
  if (honest !== undefined) return honest;
  const canvas = Object.assign(document.createElement("canvas"), { width: 16, height: 16 });
  const g = canvas.getContext("2d", { willReadFrequently: true });
  const colours = [
    [32, 64, 96],
    [192, 128, 64],
  ];
  colours.forEach((c, i) => {
    g.fillStyle = `rgb(${c})`;
    g.fillRect(0, i * 8, 16, 8);
  });
  const { data } = g.getImageData(0, 0, 16, 16);
  return (honest = data.every((v, i) => i % 4 === 3 || Math.abs(v - colours[i >> 9][i % 4]) < 5));
}

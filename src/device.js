// Keep the lighter stadium when rotating a phone or a touch tablet.
export const compactGPU = () =>
  innerWidth < 700 ||
  (navigator.maxTouchPoints > 0 && Math.min(innerWidth, innerHeight) <= 1100);

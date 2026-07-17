(function () {
  const TAU = Math.PI * 2;

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function invLerp(a, b, value) {
    if (a === b) return 0;
    return clamp((value - a) / (b - a), 0, 1);
  }

  function rand(min, max) {
    return min + Math.random() * (max - min);
  }

  function chancePerSecond(chance, dt) {
    return Math.random() < 1 - Math.pow(1 - chance, dt);
  }

  function angleTo(x, y) {
    return Math.atan2(y, x);
  }

  function angleDelta(a, b) {
    let d = (b - a + Math.PI) % TAU - Math.PI;
    if (d < -Math.PI) d += TAU;
    return d;
  }

  function dist(a, b) {
    const dx = a.x - b.x;
    const dy = a.y - b.y;
    return Math.hypot(dx, dy);
  }

  window.Utils = { TAU, clamp, lerp, invLerp, rand, chancePerSecond, angleTo, angleDelta, dist };
})();

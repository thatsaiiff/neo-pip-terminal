/**
 * Single-context liquidGL manager with prefers-reduced-motion / low-power fallback.
 * Note: Never attaches liquidGL over the live candle canvas; chart overlays use CSS glass.
 */
(function (global) {
  'use strict';

  let lgInstance = null;
  let resyncTimer = null;

  function isLowPowerOrReducedMotion() {
    try {
      if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        return true;
      }
      // On touch/mobile devices, native CSS backdrop-filter Liquid Glass is hardware-accelerated
      // and never risks WebGL/html2canvas overlays intercepting bottom-nav or dock taps.
      if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) {
        return true;
      }
      if (window.innerWidth <= 960) {
        return true;
      }
      if (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2) {
        return true;
      }
    } catch (_) {}
    return false;
  }

  function initLiquidGlass() {
    if (lgInstance) return lgInstance;
    if (isLowPowerOrReducedMotion()) {
      document.documentElement.classList.add('lg-css-fallback');
      return null;
    }
    if (typeof global.liquidGL !== 'function') {
      document.documentElement.classList.add('lg-css-fallback');
      return null;
    }
    const targets = document.querySelectorAll('.liquidGL-surface');
    if (!targets.length) return null;

    try {
      lgInstance = global.liquidGL({
        engine: 'auto',
        snapshot: '#liquid-bg-mesh',
        target: '.liquidGL-surface',
        resolution: 1.5,
        refraction: 0.012,
        bevelDepth: 0.08,
        bevelWidth: 0.14,
        frost: 6,
        shadow: true,
        specular: true,
        reveal: 'fade',
        tilt: false,
        magnify: 1,
        tint: 'rgba(14, 18, 28, 0.42)',
        on: {
          init(instance) {
            document.documentElement.classList.add('lg-webgl-active');
            if (typeof global.liquidGL?.syncWith === 'function') {
              try { global.liquidGL.syncWith(); } catch (_) {}
            }
            return instance;
          },
        },
      });
    } catch (_) {
      document.documentElement.classList.add('lg-css-fallback');
      lgInstance = null;
    }
    return lgInstance;
  }

  function resyncLiquidGlass() {
    if (resyncTimer) clearTimeout(resyncTimer);
    resyncTimer = setTimeout(() => {
      if (!lgInstance && typeof global.liquidGL === 'function' && !isLowPowerOrReducedMotion()) {
        initLiquidGlass();
        return;
      }
      if (lgInstance && typeof global.liquidGL?.syncWith === 'function') {
        try { global.liquidGL.syncWith(); } catch (_) {}
      }
    }, 120);
  }

  global.initLiquidGlass = initLiquidGlass;
  global.resyncLiquidGlass = resyncLiquidGlass;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => setTimeout(initLiquidGlass, 80));
  } else {
    setTimeout(initLiquidGlass, 80);
  }
})(typeof window !== 'undefined' ? window : this);

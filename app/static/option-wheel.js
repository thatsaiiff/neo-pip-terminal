/**
 * OptionWheel — React Bits (JavaScript + CSS Engine)
 * High-performance, frame-rate-independent 3D curving dial with exponential easing,
 * drag/touch physics, pointer capture, and acoustic tick feedback.
 */
(function (global) {
  'use strict';

  let sharedAudioCtx = null;
  function playSyntheticTick(volume = 0.4) {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      if (!sharedAudioCtx) sharedAudioCtx = new Ctx();
      if (sharedAudioCtx.state === 'suspended') sharedAudioCtx.resume().catch(() => {});
      const now = sharedAudioCtx.currentTime;
      const osc = sharedAudioCtx.createOscillator();
      const gain = sharedAudioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1400, now);
      osc.frequency.exponentialRampToValueAtTime(320, now + 0.022);
      gain.gain.setValueAtTime(Math.min(Math.max(volume, 0.01), 1) * 0.15, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.022);
      osc.connect(gain);
      gain.connect(sharedAudioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.025);
    } catch (_) {}
  }

  function createOptionWheel(rootElement, props = {}) {
    if (!rootElement) return null;

    let items = Array.isArray(props.items) && props.items.length ? props.items : ['Item 1', 'Item 2', 'Item 3'];
    let selectedIndex = typeof props.defaultSelected === 'number' ? props.defaultSelected : 0;
    selectedIndex = Math.max(0, Math.min(items.length - 1, selectedIndex));

    let textColor = props.textColor || '#94a3b8';
    let activeColor = props.activeColor || '#ffffff';
    let side = props.side === 'right' ? 'right' : 'left';
    let fontSize = typeof props.fontSize === 'number' ? props.fontSize : 2.2;
    let spacing = typeof props.spacing === 'number' ? props.spacing : 1.35;
    let curve = typeof props.curve === 'number' ? props.curve : 1;
    let tilt = typeof props.tilt === 'number' ? props.tilt : 6;
    let blur = typeof props.blur === 'number' ? props.blur : 2;
    let fade = typeof props.fade === 'number' ? props.fade : 0.25;
    let minOpacity = typeof props.minOpacity === 'number' ? props.minOpacity : 0.05;
    let smoothing = typeof props.smoothing === 'number' ? props.smoothing : 200;
    let inset = typeof props.inset === 'number' ? props.inset : 60;
    let loop = Boolean(props.loop);
    let draggable = props.draggable !== false;
    let soundUrl = props.soundUrl || '';
    let soundVolume = typeof props.soundVolume === 'number' ? props.soundVolume : 0.45;
    let onChange = typeof props.onChange === 'function' ? props.onChange : null;
    let className = props.className || '';

    let pos = selectedIndex;
    let target = selectedIndex;
    let selectedRef = selectedIndex;
    let rafId = null;
    let lastTime = performance.now();
    let wheelTimer = null;
    let drag = null;
    let dragMoved = false;
    let isDragging = false;
    let lastTick = 0;
    let audio = null;

    const wheelWrapper = document.createElement('div');
    wheelWrapper.setAttribute('role', 'listbox');
    wheelWrapper.tabIndex = 0;
    wheelWrapper.setAttribute('aria-label', 'Option wheel');
    rootElement.innerHTML = '';
    rootElement.appendChild(wheelWrapper);

    let itemEls = [];

    function updateStyleProps() {
      wheelWrapper.className = `option-wheel${side === 'right' ? ' option-wheel--right' : ''}${isDragging ? ' option-wheel--dragging' : ''}${className ? ` ${className}` : ''}`;
      wheelWrapper.style.setProperty('--ow-text-color', textColor);
      wheelWrapper.style.setProperty('--ow-active-color', activeColor);
      wheelWrapper.style.setProperty('--ow-font-size', `${fontSize}rem`);
      wheelWrapper.style.setProperty('--ow-inset', `${inset}px`);
    }

    function renderItems() {
      wheelWrapper.innerHTML = '';
      itemEls = [];
      items.forEach((label, idx) => {
        const item = document.createElement('div');
        item.setAttribute('role', 'option');
        item.setAttribute('aria-selected', idx === selectedIndex ? 'true' : 'false');
        item.className = `option-wheel__item${idx === selectedIndex ? ' option-wheel__item--selected' : ''}`;
        item.textContent = String(label);
        item.dataset.index = String(idx);
        wheelWrapper.appendChild(item);
        itemEls.push(item);
      });
      updateStyleProps();
    }

    function getRemPx() {
      return parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    }

    function getRowH() {
      return Math.max(fontSize * spacing * getRemPx(), 1);
    }

    function playTick() {
      const now = performance.now();
      if (now - lastTick < 65) return;
      lastTick = now;
      if (soundUrl) {
        if (!audio || audio.src !== soundUrl) {
          audio = new Audio(soundUrl);
          audio.preload = 'auto';
        }
        audio.volume = Math.min(Math.max(soundVolume, 0), 1);
        audio.currentTime = 0;
        audio.play()?.catch(() => {});
      } else {
        playSyntheticTick(soundVolume);
      }
    }

    function runFrame(now) {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      const tau = Math.max(smoothing, 1) / 1000;
      const k = 1 - Math.exp(-dt / tau);

      let next = pos + (target - pos) * k;
      const settled = Math.abs(target - next) < 0.001;
      if (settled) next = target;
      pos = next;

      const n = items.length;
      const mirror = side === 'right' ? -1 : 1;
      const rowH = getRowH();
      const tiltRad = (tilt * Math.PI) / 180;
      const R = tiltRad > 0.0005 ? rowH / tiltRad : 0;

      for (let i = 0; i < n; i++) {
        const el = itemEls[i];
        if (!el) continue;
        let d = i - next;
        if (loop && n > 1) {
          d = ((d % n) + n) % n;
          if (d > n / 2) d -= n;
        }
        const dist = Math.abs(d);
        let x = 0;
        let y = d * rowH;
        let rot = 0;
        if (R > 0) {
          const ang = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, d * tiltRad));
          y = R * Math.sin(ang);
          x = -mirror * R * (1 - Math.cos(ang)) * curve;
          rot = (mirror * ang * 180) / Math.PI;
        }
        el.style.transform = `translate(${x.toFixed(2)}px, calc(${y.toFixed(2)}px - 50%)) rotate(${rot.toFixed(3)}deg)`;
        el.style.opacity = String(Math.max(minOpacity, 1 - dist * fade));
        el.style.filter = blur > 0 ? `blur(${(dist * blur).toFixed(2)}px)` : 'none';
        el.style.setProperty('--ow-p', Math.max(0, 1 - Math.min(dist, 1)).toFixed(4));
        el.classList.toggle('option-wheel__item--selected', Math.round(next) === i);
      }

      if (!settled) {
        rafId = requestAnimationFrame(runFrame);
      } else {
        rafId = null;
      }
    }

    function startLoop() {
      if (rafId != null) cancelAnimationFrame(rafId);
      lastTime = performance.now();
      rafId = requestAnimationFrame(runFrame);
    }

    function applyTarget(value, snap) {
      let v = value;
      const n = items.length;
      if (!loop) v = Math.min(Math.max(v, 0), Math.max(n - 1, 0));
      if (snap) v = Math.round(v);
      target = v;
      const idx = ((Math.round(v) % n) + n) % n;
      if (idx !== selectedRef) {
        selectedRef = idx;
        selectedIndex = idx;
        itemEls.forEach((el, i) => {
          el.setAttribute('aria-selected', i === idx ? 'true' : 'false');
        });
        if (onChange) onChange(idx, items[idx]);
        playTick();
      }
      startLoop();
    }

    // Wheel listener
    function onWheel(e) {
      e.preventDefault();
      const rowH = getRowH();
      const delta = e.deltaMode === 1 ? e.deltaY * 24 : e.deltaY;
      const step = Math.max(-1, Math.min(1, delta / rowH));
      applyTarget(target + step, false);
      if (wheelTimer) clearTimeout(wheelTimer);
      wheelTimer = setTimeout(() => applyTarget(target, true), 140);
    }

    function onPointerDown(e) {
      if (!draggable) return;
      drag = { y: e.clientY, start: target, id: e.pointerId };
      dragMoved = false;
      isDragging = true;
      wheelWrapper.classList.add('option-wheel--dragging');
    }

    function onPointerMove(e) {
      if (!drag) return;
      const dy = e.clientY - drag.y;
      if (!dragMoved && Math.abs(dy) > 4) {
        dragMoved = true;
        try { wheelWrapper.setPointerCapture(drag.id); } catch (_) {}
      }
      if (dragMoved) {
        applyTarget(drag.start - dy / getRowH(), false);
      }
    }

    function onPointerEnd() {
      if (!drag) return;
      try { wheelWrapper.releasePointerCapture(drag.id); } catch (_) {}
      drag = null;
      isDragging = false;
      wheelWrapper.classList.remove('option-wheel--dragging');
      if (dragMoved) applyTarget(target, true);
    }

    function onItemClick(e) {
      const targetEl = e.target.closest('.option-wheel__item');
      if (!targetEl || dragMoved) return;
      const index = parseInt(targetEl.dataset.index, 10);
      if (isNaN(index)) return;
      const n = items.length;
      const cur = target;
      let d = index - (((cur % n) + n) % n);
      if (loop && n > 1) {
        if (d > n / 2) d -= n;
        else if (d < -n / 2) d += n;
      }
      applyTarget(cur + d, true);
    }

    function onKeyDown(e) {
      let delta = null;
      if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') delta = -1;
      else if (e.key === 'ArrowDown' || e.key === 'ArrowRight') delta = 1;
      if (delta == null) return;
      e.preventDefault();
      applyTarget(Math.round(target) + delta, true);
    }

    wheelWrapper.addEventListener('wheel', onWheel, { passive: false });
    wheelWrapper.addEventListener('pointerdown', onPointerDown);
    wheelWrapper.addEventListener('pointermove', onPointerMove);
    wheelWrapper.addEventListener('pointerup', onPointerEnd);
    wheelWrapper.addEventListener('pointercancel', onPointerEnd);
    wheelWrapper.addEventListener('click', onItemClick);
    wheelWrapper.addEventListener('keydown', onKeyDown);

    renderItems();
    applyTarget(selectedIndex, true);

    return {
      setItems(newItems, newSelected = 0) {
        if (Array.isArray(newItems) && newItems.length) {
          items = newItems;
          selectedIndex = Math.max(0, Math.min(items.length - 1, newSelected));
          pos = selectedIndex;
          target = selectedIndex;
          selectedRef = selectedIndex;
          renderItems();
          applyTarget(selectedIndex, true);
        }
      },
      select(index, animated = true) {
        if (typeof index === 'number' && index >= 0 && index < items.length) {
          if (!animated) {
            pos = index;
            target = index;
            selectedRef = index;
            selectedIndex = index;
            startLoop();
          } else {
            applyTarget(index, true);
          }
        }
      },
      getIndex() {
        return selectedIndex;
      },
      getItem() {
        return items[selectedIndex];
      },
      destroy() {
        if (rafId != null) cancelAnimationFrame(rafId);
        if (wheelTimer) clearTimeout(wheelTimer);
        wheelWrapper.removeEventListener('wheel', onWheel);
        wheelWrapper.removeEventListener('pointerdown', onPointerDown);
        wheelWrapper.removeEventListener('pointermove', onPointerMove);
        wheelWrapper.removeEventListener('pointerup', onPointerEnd);
        wheelWrapper.removeEventListener('pointercancel', onPointerEnd);
        wheelWrapper.removeEventListener('click', onItemClick);
        wheelWrapper.removeEventListener('keydown', onKeyDown);
        rootElement.innerHTML = '';
      }
    };
  }

  global.createOptionWheel = createOptionWheel;
  global.OptionWheel = createOptionWheel;

})(typeof window !== 'undefined' ? window : this);

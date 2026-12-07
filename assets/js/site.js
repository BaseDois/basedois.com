/* BaseDois · basedois.com
   Movimento da página: o campo de bits ao fundo e a decodificação do título.
   Sem este arquivo a página continua completa e legível. */
(() => {
  'use strict';

  const STORAGE_KEY = 'basedois:animacao';
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  const storage = {
    get() {
      try {
        return localStorage.getItem(STORAGE_KEY);
      } catch {
        return null;
      }
    },
    set(value) {
      try {
        localStorage.setItem(STORAGE_KEY, value);
      } catch {
        /* navegador sem armazenamento: a escolha vale só para esta visita */
      }
    },
  };

  const randomBit = () => (Math.random() < 0.5 ? '0' : '1');
  const clamp01 = (v) => Math.min(1, Math.max(0, v));
  const smooth = (t) => t * t * (3 - 2 * t);

  /* Ano do copyright: o HTML já traz o ano; aqui só avança se o ano virar. */
  function updateYear() {
    const el = document.querySelector('[data-year]');
    if (!el) return;
    const year = new Date().getFullYear();
    if (year > Number(el.textContent)) el.textContent = String(year);
  }

  /* Título: cada letra começa como 0 ou 1 e se resolve da esquerda para a direita.
     Leitores de tela recebem o texto completo desde o início. */
  function decodeTitle(el, { start = 380, step = 42, jitter = 110, tick = 60 } = {}) {
    const text = el.textContent.trim();
    if (!text) return;

    const label = document.createElement('span');
    label.className = 'sr-only';
    label.textContent = text;

    const visual = document.createElement('span');
    visual.setAttribute('aria-hidden', 'true');

    const chars = [];
    text.split(' ').forEach((word, index) => {
      if (index > 0) visual.append(' ');
      const wordEl = document.createElement('span');
      wordEl.className = 'decode__word';
      for (const ch of word) {
        const charEl = document.createElement('span');
        charEl.className = 'decode__char';
        charEl.textContent = ch;
        charEl.dataset.bit = randomBit();
        wordEl.append(charEl);
        chars.push({ el: charEl, at: start + chars.length * step + Math.random() * jitter, done: false });
      }
      visual.append(wordEl);
    });

    el.replaceChildren(label, visual);

    const t0 = performance.now();
    let lastTick = t0;
    let pending = chars.length;

    function frame(now) {
      const elapsed = now - t0;
      const flip = now - lastTick >= tick;
      if (flip) lastTick = now;

      for (const c of chars) {
        if (c.done) continue;
        if (elapsed >= c.at) {
          c.done = true;
          pending -= 1;
          c.el.removeAttribute('data-bit');
          c.el.classList.add('is-set');
        } else if (flip && Math.random() < 0.45) {
          c.el.dataset.bit = c.el.dataset.bit === '0' ? '1' : '0';
        }
      }

      if (pending > 0) {
        requestAnimationFrame(frame);
      } else {
        /* Devolve o texto puro, com o kerning normal da fonte. */
        setTimeout(() => {
          el.textContent = text;
        }, 400);
      }
    }

    requestAnimationFrame(frame);
  }

  /* Campo de bits: uma grade de 0 e 1 que vira devagar ao fundo.
     Fica mais calmo atrás do texto e do rodapé, e acende perto do mouse. */
  function createBitfield() {
    const canvas = document.createElement('canvas');
    canvas.className = 'bitfield';
    canvas.setAttribute('aria-hidden', 'true');
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    document.body.prepend(canvas);

    const FLIPS_PER_CELL_PER_SECOND = 0.0065;
    const GLOW_DECAY_MS = 1100;

    let width = 0;
    let height = 0;
    let size = 28;
    let cols = 0;
    let rows = 0;
    let offX = 0;
    let offY = 0;
    let bits = new Uint8Array(0);
    let base = new Float32Array(0);
    let calm = new Float32Array(0);
    let glow = new Float32Array(0);
    const lit = new Set();
    const pointer = { x: 0, y: 0, moved: false };
    let running = false;
    let raf = 0;
    let last = 0;
    let budget = 0;

    function drawCell(i, clear = true) {
      const x = offX + (i % cols) * size;
      const y = offY + Math.floor(i / cols) * size;
      if (clear) ctx.clearRect(x, y, size, size);
      /* O brilho do mouse é menos atenuado que o fundo, para aparecer também perto do texto. */
      const alpha = Math.min(1, base[i] * calm[i] + glow[i] * 0.5 * (0.4 + 0.6 * calm[i]));
      ctx.fillStyle = `rgba(255,255,255,${alpha.toFixed(3)})`;
      ctx.fillText(bits[i] ? '1' : '0', x + size / 2, y + size / 2);
    }

    function layout() {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(1, Math.round(rect.width));
      height = Math.max(1, Math.round(rect.height));
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      size = Math.round(Math.min(34, Math.max(22, width / 46)));
      cols = Math.ceil(width / size) + 1;
      rows = Math.ceil(height / size) + 1;
      offX = Math.floor((width - cols * size) / 2);
      offY = Math.floor((height - rows * size) / 2);

      const n = cols * rows;
      bits = new Uint8Array(n);
      base = new Float32Array(n);
      calm = new Float32Array(n);
      glow = new Float32Array(n);
      lit.clear();

      const cx = width / 2;
      const cy = height * 0.48;
      const rx = Math.max(width * 0.36, 180);
      const ry = Math.max(height * 0.3, 160);

      for (let i = 0; i < n; i++) {
        const x = offX + ((i % cols) + 0.5) * size;
        const y = offY + (Math.floor(i / cols) + 0.5) * size;
        const center = smooth(clamp01((Math.hypot((x - cx) / rx, (y - cy) / ry) - 0.7) / 0.9));
        const bottom = smooth(clamp01((height - y - 30) / 90));
        calm[i] = (0.16 + 0.84 * center) * (0.3 + 0.7 * bottom);
        bits[i] = Math.random() < 0.5 ? 0 : 1;
        base[i] = 0.04 + Math.random() * 0.07;
      }

      ctx.font = `500 ${Math.round(size * 0.46)}px "Space Grotesk", ui-monospace, monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.clearRect(0, 0, width, height);
      for (let i = 0; i < n; i++) drawCell(i, false);
    }

    function frame(now) {
      const dt = Math.min(64, now - last);
      last = now;

      budget += bits.length * FLIPS_PER_CELL_PER_SECOND * (dt / 1000);
      while (budget >= 1) {
        budget -= 1;
        const i = Math.floor(Math.random() * bits.length);
        bits[i] ^= 1;
        glow[i] = Math.max(glow[i], (0.35 + Math.random() * 0.4) * calm[i]);
        lit.add(i);
      }

      if (pointer.moved) {
        pointer.moved = false;
        const radius = size * 4.5;
        const c0 = Math.max(0, Math.floor((pointer.x - offX - radius) / size));
        const c1 = Math.min(cols - 1, Math.floor((pointer.x - offX + radius) / size));
        const r0 = Math.max(0, Math.floor((pointer.y - offY - radius) / size));
        const r1 = Math.min(rows - 1, Math.floor((pointer.y - offY + radius) / size));
        for (let r = r0; r <= r1; r++) {
          for (let c = c0; c <= c1; c++) {
            const dx = offX + (c + 0.5) * size - pointer.x;
            const dy = offY + (r + 0.5) * size - pointer.y;
            const k = 1 - Math.hypot(dx, dy) / radius;
            if (k <= 0) continue;
            const i = r * cols + c;
            glow[i] = Math.max(glow[i], k * k * 0.95);
            if (Math.random() < k * 0.05) bits[i] ^= 1;
            lit.add(i);
          }
        }
      }

      const decay = dt / GLOW_DECAY_MS;
      for (const i of lit) {
        glow[i] = Math.max(0, glow[i] - decay);
        drawCell(i);
        if (glow[i] === 0) lit.delete(i);
      }
    }

    function loop(now) {
      if (!running) return;
      frame(now);
      raf = requestAnimationFrame(loop);
    }

    function play() {
      if (running) return;
      running = true;
      last = performance.now();
      raf = requestAnimationFrame(loop);
    }

    function pause() {
      running = false;
      cancelAnimationFrame(raf);
      for (const i of lit) {
        glow[i] = 0;
        drawCell(i);
      }
      lit.clear();
    }

    window.addEventListener(
      'pointermove',
      (event) => {
        if (!running || event.pointerType === 'touch') return;
        pointer.x = event.clientX;
        pointer.y = event.clientY;
        pointer.moved = true;
      },
      { passive: true },
    );

    let resizeTimer = 0;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        const rect = canvas.getBoundingClientRect();
        if (Math.round(rect.width) !== width || Math.round(rect.height) !== height) layout();
      }, 150);
    });

    /* Espera a Space Grotesk para os dígitos do canvas saírem na fonte da marca. */
    const fontReady = document.fonts
      ? document.fonts.load(`500 16px "Space Grotesk"`).catch(() => null)
      : Promise.resolve();
    fontReady.then(() => {
      layout();
      canvas.classList.add('is-ready');
    });

    return { play, pause };
  }

  function init() {
    updateYear();

    const stored = storage.get();
    let enabled = stored === null ? !reduceMotion.matches : stored === '1';

    const title = document.querySelector('[data-decode]');
    if (title && enabled) decodeTitle(title);

    const field = createBitfield();
    if (!field) return;

    const toggle = document.querySelector('[data-motion-toggle]');
    const bit = document.querySelector('[data-motion-bit]');

    function sync() {
      if (toggle) toggle.setAttribute('aria-pressed', String(enabled));
      if (bit) bit.textContent = enabled ? '1' : '0';
      if (enabled && !document.hidden) field.play();
      else field.pause();
    }

    if (toggle) {
      toggle.hidden = false;
      toggle.addEventListener('click', () => {
        enabled = !enabled;
        storage.set(enabled ? '1' : '0');
        sync();
      });
    }

    reduceMotion.addEventListener('change', () => {
      if (storage.get() !== null) return;
      enabled = !reduceMotion.matches;
      sync();
    });

    document.addEventListener('visibilitychange', sync);
    sync();
  }

  init();
})();

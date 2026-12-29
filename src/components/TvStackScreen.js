import * as THREE from 'three';

const SIZE = 1024; // РУЧНАЯ ПОДГОНКА: разрешение канваса (512 / 1024 / 2048)

// РУЧНАЯ ПОДГОНКА:
// scale — размер экрана в кадре (0.94..1.0)
// angle / offsetX / offsetY — оставь 0, если поворот уже задан через remapTvDisplayUV
const SCREEN_TRANSFORM = {
  scale: 0.94,
  angle: 0,
  offsetX: 0,
  offsetY: 0,
  borderColor: '#05070c',
};

function createCanvas(size) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  return { canvas, ctx: canvas.getContext('2d') };
}

export class TvStackScreen {
  constructor(slides = []) {
    this.slides = slides;
    this.index = 0;

    // Финальный canvas, который уходит в THREE.CanvasTexture
    const main = createCanvas(SIZE);
    this.canvas = main.canvas;
    this.ctx = main.ctx;

    // Временный canvas для сборки кадра и трансформации
    const off = createCanvas(SIZE);
    this.offscreen = off.canvas;
    this.offCtx = off.ctx;

    // Статичный слой (Bliss-фон, рамка XP, таскбар) — собирается один раз
    const staticLayer = createCanvas(SIZE);
    this.staticCanvas = staticLayer.canvas;
    this.staticCtx = staticLayer.ctx;
    this.buildStaticLayer();

    // Кэш готовых кадров по индексу слайда (избегает лишней 2D-работы при циклах)
    this.slideCache = new Map();

    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    // РУЧНАЯ ПОДГОНКА: LinearFilter даёт более гладкий текст; для жёсткого пиксель-арта верни NearestFilter
    this.texture.minFilter = THREE.LinearFilter;
    this.texture.magFilter = THREE.LinearFilter;
    this.texture.generateMipmaps = false;
    this.texture.flipY = false;

    this.render();
  }

  next() {
    if (!this.slides.length) return;
    this.index = (this.index + 1) % this.slides.length;
    this.render();
  }

  prev() {
    if (!this.slides.length) return;
    this.index = (this.index - 1 + this.slides.length) % this.slides.length;
    this.render();
  }

  getCurrent() {
    return this.slides[this.index] || null;
  }

  drawXpButtons(ctx, x, y, size = 56, gap = 12) {
    const labels = ['_', '□', '×'];
    labels.forEach((ch, i) => {
      const bx = x + i * (size + gap);
      const isClose = i === 2;
      ctx.fillStyle = isClose ? '#e0432e' : '#3b82f6';
      ctx.fillRect(bx, y, size, size);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4;
      ctx.strokeRect(bx + 1, y + 1, size - 2, size - 2);

      ctx.fillStyle = '#ffffff';
      ctx.font = `bold ${Math.round(size * 0.56)}px monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(ch, bx + size / 2, y + size / 2 + 2);
    });
  }

  fitText(ctx, text, maxWidth) {
    if (ctx.measureText(text).width <= maxWidth) return text;
    let trimmed = text;
    while (trimmed.length > 1 && ctx.measureText(`${trimmed}…`).width > maxWidth) {
      trimmed = trimmed.slice(0, -1);
    }
    return `${trimmed}…`;
  }

  buildStaticLayer() {
    const ctx = this.staticCtx;

    // Рабочий стол XP
    const bg = ctx.createLinearGradient(0, 0, 0, SIZE);
    bg.addColorStop(0, '#245edb');
    bg.addColorStop(0.62, '#5a9cf8');
    bg.addColorStop(0.64, '#3c8d2f');
    bg.addColorStop(1, '#1e5619');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, SIZE, SIZE);

    // Окно XP
    const wx = 48;
    const wy = 48;
    const ww = SIZE - 96;
    const wh = SIZE - 184;

    ctx.fillStyle = '#0058ee';
    ctx.fillRect(wx, wy, ww, wh);
    ctx.strokeStyle = '#003c74';
    ctx.lineWidth = 6;
    ctx.strokeRect(wx, wy, ww, wh);

    // Заголовок окна
    const titleH = 74;
    const titleGrad = ctx.createLinearGradient(wx, wy, wx + ww, wy);
    titleGrad.addColorStop(0, '#0058ee');
    titleGrad.addColorStop(0.5, '#3a93ff');
    titleGrad.addColorStop(1, '#0058ee');
    ctx.fillStyle = titleGrad;
    ctx.fillRect(wx + 8, wy + 8, ww - 16, titleH);

    this.drawXpButtons(ctx, wx + ww - 224, wy + 17, 56, 12);

    // Внутренняя серая область
    const ix = wx + 20;
    const iy = wy + 92;
    const iw = ww - 40;
    const ih = wh - 112;
    ctx.fillStyle = '#ece9d8';
    ctx.fillRect(ix, iy, iw, ih);

    // Панель задач XP снизу
    const barH = 88;
    const barGrad = ctx.createLinearGradient(0, SIZE - barH, 0, SIZE);
    barGrad.addColorStop(0, '#3168d5');
    barGrad.addColorStop(0.15, '#245edb');
    barGrad.addColorStop(1, '#1941a5');
    ctx.fillStyle = barGrad;
    ctx.fillRect(0, SIZE - barH, SIZE, barH);

    // Кнопка Пуск
    ctx.fillStyle = '#3c9f38';
    ctx.fillRect(0, SIZE - barH, 216, barH);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 36px monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('start', 52, SIZE - barH / 2 + 2);
  }

  renderSlideToOffscreen(slideIndex) {
    const { canvas, ctx } = createCanvas(SIZE);
    ctx.drawImage(this.staticCanvas, 0, 0);

    const slide = this.slides[slideIndex] || null;
    const wx = 48;
    const wy = 48;
    const ww = SIZE - 96;
    const wh = SIZE - 184;
    const titleH = 74;

    // Заголовок окна (текст)
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(slide ? slide.windowTitle : 'stack.exe', wx + 28, wy + 8 + titleH / 2);

    const ix = wx + 20;
    const iy = wy + 92;
    const iw = ww - 40;
    const ih = wh - 112;

    if (slide) {
      const headerX = ix + 24;
      const headerY = iy + 24;
      const headerW = iw - 48;
      const headerH = 136;

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(headerX, headerY, headerW, headerH);
      ctx.strokeStyle = '#7f9db9';
      ctx.lineWidth = 4;
      ctx.strokeRect(headerX, headerY, headerW, headerH);

      const barW = 22;
      ctx.fillStyle = slide.accent;
      ctx.fillRect(headerX + 18, headerY + 22, barW, headerH - 44);

      const textX = headerX + 18 + barW + 24;
      const maxTextW = headerX + headerW - textX - 20;

      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';

      ctx.fillStyle = '#111827';
      ctx.font = 'bold 48px monospace';
      ctx.fillText(this.fitText(ctx, slide.badge, maxTextW), textX, headerY + 20);

      ctx.fillStyle = '#4b5563';
      ctx.font = '28px monospace';
      ctx.fillText(this.fitText(ctx, slide.note, maxTextW), textX, headerY + 84);

      const cols = 2;
      const gap = 24;
      const gridTop = headerY + headerH + 28;
      const gridBottom = iy + ih - 76;
      const rows = Math.ceil(slide.items.length / cols);
      const cardW = (headerW - gap) / cols;
      const cardH = Math.min(98, Math.max(72, (gridBottom - gridTop - gap * (rows - 1)) / rows));

      slide.items.forEach((tech, idx) => {
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        const isLastOdd = idx === slide.items.length - 1 && slide.items.length % 2 === 1;
        const cx = isLastOdd ? headerX + (headerW - cardW) / 2 : headerX + col * (cardW + gap);
        const cy = gridTop + row * (cardH + gap);

        ctx.fillStyle = '#ffffff';
        ctx.fillRect(cx, cy, cardW, cardH);
        ctx.strokeStyle = '#9ca3af';
        ctx.lineWidth = 4;
        ctx.strokeRect(cx, cy, cardW, cardH);

        ctx.fillStyle = slide.accent;
        ctx.fillRect(cx + 16, cy + 24, 16, cardH - 48);

        ctx.fillStyle = '#111827';
        ctx.font = 'bold 32px monospace';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(this.fitText(ctx, tech, cardW - 56), cx + 46, cy + cardH / 2 + 2);
      });

      ctx.fillStyle = '#374151';
      ctx.font = 'bold 28px monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText('CLICK TV -> NEXT SLIDE', headerX, iy + ih - 24);

      ctx.textAlign = 'right';
      ctx.fillText(
        `${slideIndex + 1} / ${this.slides.length}`,
        headerX + headerW,
        iy + ih - 24
      );
    }

    // Активная вкладка в панели задач
    const barH = 88;
    if (slide) {
      ctx.fillStyle = '#3c81f0';
      ctx.fillRect(240, SIZE - barH + 12, 380, barH - 24);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 28px monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(this.fitText(ctx, slide.windowTitle, 344), 264, SIZE - barH / 2 + 1);
    }

    return canvas;
  }

  render() {
    let cached = this.slideCache.get(this.index);
    if (!cached) {
      cached = this.renderSlideToOffscreen(this.index);
      this.slideCache.set(this.index, cached);
    }

    const { scale, angle, offsetX, offsetY, borderColor } = SCREEN_TRANSFORM;
    const out = this.ctx;

    out.fillStyle = borderColor;
    out.fillRect(0, 0, SIZE, SIZE);

    out.save();
    out.translate(SIZE / 2 + offsetX, SIZE / 2 + offsetY);
    out.rotate(angle);
    out.scale(scale, scale);
    out.drawImage(cached, -SIZE / 2, -SIZE / 2);
    out.restore();

    this.texture.needsUpdate = true;
  }

  dispose() {
    for (const cached of this.slideCache.values()) {
      cached.width = 0;
      cached.height = 0;
    }
    this.slideCache.clear();

    this.staticCanvas.width = 0;
    this.staticCanvas.height = 0;
    this.offscreen.width = 0;
    this.offscreen.height = 0;
    this.canvas.width = 0;
    this.canvas.height = 0;
    this.texture.dispose();
  }
}
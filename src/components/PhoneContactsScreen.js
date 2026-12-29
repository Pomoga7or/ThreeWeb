import * as THREE from 'three';

const WIDTH = 256;
const HEIGHT = 320;

export class PhoneContactsScreen {
  constructor(contacts = []) {
    this.contacts = contacts;
    this.index = 0;

    this.canvas = document.createElement('canvas');
    this.canvas.width = WIDTH;
    this.canvas.height = HEIGHT;
    this.ctx = this.canvas.getContext('2d');

    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.minFilter = THREE.NearestFilter;
    this.texture.magFilter = THREE.NearestFilter;
    this.texture.generateMipmaps = false;
    this.texture.flipY = false;



    this.lastMinute = -1;
    this.render();
  }

  next() {
    if (!this.contacts.length) return;
    this.index = (this.index + 1) % this.contacts.length;
    this.render();
  }

  prev() {
    if (!this.contacts.length) return;
    this.index = (this.index - 1 + this.contacts.length) % this.contacts.length;
    this.render();
  }

  getCurrent() {
    return this.contacts[this.index] || null;
  }

  update() {
    const minute = new Date().getMinutes();
    if (minute !== this.lastMinute) {
      this.render();
    }
  }

  drawIcon(ctx, type, accent) {
    const cx = WIDTH / 2;
    const cy = 122;

    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.strokeStyle = accent;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(cx - 42, cy - 42, 84, 84, 14);
    ctx.fill();
    ctx.stroke();

    if (type === 'tg') {
      // Бумажный самолётик
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.moveTo(cx + 26, cy - 20);
      ctx.lineTo(cx - 26, cy + 2);
      ctx.lineTo(cx - 6, cy + 10);
      ctx.lineTo(cx + 26, cy - 20);
      ctx.lineTo(cx + 12, cy + 24);
      ctx.lineTo(cx - 4, cy + 12);
      ctx.closePath();
      ctx.fill();
    } else if (type === 'mail') {
      // Конверт
      ctx.strokeStyle = accent;
      ctx.lineWidth = 4;
      ctx.strokeRect(cx - 26, cy - 18, 52, 36);
      ctx.beginPath();
      ctx.moveTo(cx - 26, cy - 18);
      ctx.lineTo(cx, cy + 4);
      ctx.lineTo(cx + 26, cy - 18);
      ctx.stroke();
    } else {
      // Универсальная иконка для новых контактов
      ctx.fillStyle = accent;
      ctx.font = 'bold 28px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('#', cx, cy + 2);
    }

    ctx.restore();
  }

  render() {
    const ctx = this.ctx;
    const now = new Date();
    this.lastMinute = now.getMinutes();

    const hours = String(now.getHours()).padStart(2, '0');
    const minutes = String(now.getMinutes()).padStart(2, '0');
    const timeStr = `${hours}:${minutes}`;

    const contact = this.getCurrent();
    const accent = contact?.accent || '#7dd3fc';

    // Фон экрана в стиле старой Nokia
    const grad = ctx.createLinearGradient(0, 0, 0, HEIGHT);
    grad.addColorStop(0, '#10246e');
    grad.addColorStop(0.55, '#081030');
    grad.addColorStop(1, '#040612');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    // Верхний статус-бар
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.fillRect(0, 0, WIDTH, 28);

    // Индикатор сигнала
    for (let i = 0; i < 4; i++) {
      const h = 4 + i * 3;
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(10 + i * 5, 22 - h, 3, h);
    }

    ctx.fillStyle = '#9be7ff';
    ctx.font = 'bold 12px monospace';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillText('GSM', 36, 15);

    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.fillText(timeStr, WIDTH / 2, 15);

    // Батарея
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 2;
    ctx.strokeRect(WIDTH - 34, 8, 22, 13);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(WIDTH - 12, 11, 3, 7);
    ctx.fillStyle = '#4ade80';
    ctx.fillRect(WIDTH - 31, 11, 16, 7);

    // Счётчик контактов
    const counter = this.contacts.length
      ? `${String(this.index + 1).padStart(2, '0')}/${String(this.contacts.length).padStart(2, '0')}`
      : '00/00';
    ctx.fillStyle = 'rgba(155, 231, 255, 0.8)';
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'right';
    ctx.fillText(counter, WIDTH - 14, 48);
    ctx.textAlign = 'left';
    ctx.fillText('CONTACTS', 14, 48);

    if (contact) {
      this.drawIcon(ctx, contact.icon, accent);

      ctx.textAlign = 'center';
      ctx.fillStyle = accent;
      ctx.font = 'bold 22px monospace';
      ctx.fillText(contact.label, WIDTH / 2, 198);

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 28px monospace';
      ctx.fillText(contact.value, WIDTH / 2, 230);

      // Точки-индикаторы
      if (this.contacts.length > 1) {
        const gap = 14;
        const startX = WIDTH / 2 - ((this.contacts.length - 1) * gap) / 2;
        this.contacts.forEach((c, idx) => {
          ctx.fillStyle = idx === this.index ? accent : 'rgba(255,255,255,0.28)';
          ctx.beginPath();
          ctx.arc(startX + idx * gap, 260, idx === this.index ? 4 : 3, 0, Math.PI * 2);
          ctx.fill();
        });
      }
    } else {
      ctx.textAlign = 'center';
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '14px monospace';
      ctx.fillText('NO CONTACTS', WIDTH / 2, 160);
    }

    // Нижние софт-клавиши
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.fillRect(0, HEIGHT - 32, WIDTH, 32);
    ctx.strokeStyle = 'rgba(155, 231, 255, 0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, HEIGHT - 32);
    ctx.lineTo(WIDTH, HEIGHT - 32);
    ctx.stroke();

    ctx.fillStyle = '#9be7ff';
    ctx.font = 'bold 13px monospace';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillText('Menu', 12, HEIGHT - 16);
    ctx.textAlign = 'right';
    ctx.fillText('Next ►', WIDTH - 12, HEIGHT - 16);
    ctx.textAlign = 'left';

    // Сканлайны
    ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
    for (let y = 0; y < HEIGHT; y += 3) {
      ctx.fillRect(0, y, WIDTH, 1);
    }

    this.texture.needsUpdate = true;
  }

  dispose() {
    this.texture.dispose();
  }
}
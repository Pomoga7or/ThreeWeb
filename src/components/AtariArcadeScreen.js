
import * as THREE from 'three';

const WIDTH = 512;
const HEIGHT = 384;
const PLAYER_BOUNDS = { minX: 8, maxX: WIDTH - 8, minY: 46, maxY: HEIGHT - 10 };
const MAX_LIVES = 5;
const POWERUP_DROP_CHANCE = 0.18;
const WEAPON_DURATION = 10;
const SHIELD_DURATION = 7;

function evalCubicBezier(p0, p1, p2, p3, t) {
    const u = 1 - t;
    const tt = t * t;
    const uu = u * u;
    const uuu = uu * u;
    const ttt = tt * t;
    return {
        x: uuu * p0.x + 3 * uu * t * p1.x + 3 * u * tt * p2.x + ttt * p3.x,
        y: uuu * p0.y + 3 * uu * t * p1.y + 3 * u * tt * p2.y + ttt * p3.y,
    };
}

function sampleSpline(points, steps = 48) {
    const [p0, p1, p2, p3] = points;
    const out = [];
    for (let i = 0; i <= steps; i++) {
        out.push(evalCubicBezier(p0, p1, p2, p3, i / steps));
    }
    return out;
}

function pointToSegmentDistance(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lengthSq = dx * dx + dy * dy;
    if (lengthSq === 0) return Math.hypot(px - x1, py - y1);
    const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lengthSq));
    const nearestX = x1 + t * dx;
    const nearestY = y1 + t * dy;
    return Math.hypot(px - nearestX, py - nearestY);
}

const PLAYER_SPLINES = [
    [{ x: 52, y: 92 }, { x: 96, y: 74 }, { x: 132, y: 112 }, { x: 172, y: 96 }],
    [{ x: 52, y: 196 }, { x: 98, y: 218 }, { x: 134, y: 174 }, { x: 176, y: 196 }],
    [{ x: 52, y: 300 }, { x: 96, y: 280 }, { x: 132, y: 318 }, { x: 172, y: 298 }],
];

const ENEMY_SPLINES = [
    [{ x: 492, y: 88 }, { x: 390, y: 64 }, { x: 290, y: 118 }, { x: 64, y: 92 }],
    [{ x: 492, y: 196 }, { x: 395, y: 152 }, { x: 285, y: 240 }, { x: 64, y: 196 }],
    [{ x: 492, y: 302 }, { x: 390, y: 328 }, { x: 290, y: 274 }, { x: 64, y: 302 }],
    [{ x: 492, y: 140 }, { x: 375, y: 275 }, { x: 255, y: 105 }, { x: 64, y: 245 }],
];

export class AtariArcadeScreen {
    constructor() {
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

        this.sampledPlayerSplines = PLAYER_SPLINES.map((pts) => sampleSpline(pts, 48));
        this.sampledEnemySplines = ENEMY_SPLINES.map((pts) => sampleSpline(pts, 64));

        this.mode = 'menu';
        this.menuIndex = 0;
        this.showSplinesOverlay = false;

        this.score = 0;
        this.wave = 1;
        this.highScore = 0;
        this.lives = 3;
        this.elapsed = 0;

        this.playerPos = { x: 90, y: HEIGHT / 2 };
        this.playerSpeed = 220;
        this.input = { up: false, down: false, left: false, right: false };

        this.fireCooldown = 0;
        this.invulnTimer = 0;
        this.shieldTimer = 0;
        this.weaponType = 'normal';
        this.weaponTimer = 0;
        this.playerLaser = null;

        this.spawnTimer = 0.6;
        this.playerBullets = [];
        this.enemyBullets = [];
        this.enemies = [];
        this.powerups = [];
        this.particles = [];

        this.renderFrame();
    }

    getPlayerPoint(lane, alongT) {
        const spline = PLAYER_SPLINES[lane] || PLAYER_SPLINES[1];
        const t = 0.15 + Math.min(1, Math.max(0, alongT)) * 0.7;
        return evalCubicBezier(spline[0], spline[1], spline[2], spline[3], t);
    }

    getEnemyPoint(splineIndex, t) {
        const spline = ENEMY_SPLINES[splineIndex % ENEMY_SPLINES.length];
        return evalCubicBezier(spline[0], spline[1], spline[2], spline[3], t);
    }

    setDirection(direction, pressed) {
        if (!Object.prototype.hasOwnProperty.call(this.input, direction)) return;

        if (this.mode === 'menu') {
            if (pressed && direction === 'up') this.moveUp();
            if (pressed && direction === 'down') this.moveDown();
            return;
        }

        if (this.mode !== 'playing') return;
        this.input[direction] = pressed;
    }

    releaseDirections() {
        this.input.up = false;
        this.input.down = false;
        this.input.left = false;
        this.input.right = false;
    }

    startNewGame() {
        this.mode = 'playing';
        this.score = 0;
        this.wave = 1;
        this.lives = 3;
        this.playerPos = { x: 90, y: HEIGHT / 2 };
        this.releaseDirections();

        this.fireCooldown = 0;
        this.invulnTimer = 0;
        this.shieldTimer = 0;
        this.weaponType = 'normal';
        this.weaponTimer = 0;
        this.playerLaser = null;

        this.spawnTimer = 2.4;
        this.playerBullets = [];
        this.enemyBullets = [];
        this.enemies = [];
        this.powerups = [];
        this.particles = [];

        this.spawnEnemyWave();
        this.renderFrame();
    }

    moveUp() {
        if (this.mode === 'menu') {
            this.menuIndex = (this.menuIndex - 1 + 3) % 3;
            this.renderFrame();
            return;
        }
        if (this.mode === 'playing') {
            this.playerPos.y = Math.max(PLAYER_BOUNDS.minY, this.playerPos.y - 24);
        }
    }

    moveDown() {
        if (this.mode === 'menu') {
            this.menuIndex = (this.menuIndex + 1) % 3;
            this.renderFrame();
            return;
        }
        if (this.mode === 'playing') {
            this.playerPos.y = Math.min(PLAYER_BOUNDS.maxY, this.playerPos.y + 24);
        }
    }

    triggerAction() {
        if (this.mode === 'menu') {
            if (this.menuIndex === 0) {
                this.startNewGame();
            } else if (this.menuIndex === 1) {
                this.showSplinesOverlay = !this.showSplinesOverlay;
                this.renderFrame();
            } else if (this.menuIndex === 2) {
                this.score = 0;
                this.highScore = 0;
                this.renderFrame();
            }
            return;
        }

        if (this.mode === 'gameover') {
            this.mode = 'menu';
            this.releaseDirections();
            this.renderFrame();
            return;
        }

        if (this.mode === 'playing') {
            this.shootPlayer();
        }
    }

    shootPlayer() {
        if (this.fireCooldown > 0) return;

        if (this.weaponType === 'laser') {
            this.fireCooldown = 0.42;
            this.playerLaser = { timer: 0.16 };
            return;
        }

        if (this.weaponType === 'spread') {
            this.fireCooldown = 0.28;
            const angles = [-0.38, -0.19, 0, 0.19, 0.38];

            angles.forEach((angle) => {
                const speed = 440;
                this.playerBullets.push({
                    x: this.playerPos.x + 14,
                    y: this.playerPos.y,
                    vx: Math.cos(angle) * speed,
                    vy: Math.sin(angle) * speed,
                });
            });
            return;
        }

        this.fireCooldown = 0.18;
        this.playerBullets.push({
            x: this.playerPos.x + 14,
            y: this.playerPos.y,
            vx: 440,
            vy: 0,
        });
    }

    spawnEnemyWave() {
        const wave = this.wave || 1;
        const count = Math.min(6, 2 + Math.floor((wave - 1) / 2));

        for (let i = 0; i < count; i++) {
            let type = 'basic';

            if (wave >= 3 && i === count - 1) {
                type = 'interceptor';
            }

            if (wave >= 5 && i === count - 1) {
                type = 'heavy';
            }

            if (wave >= 7) {
                const roll = Math.random();
                if (roll < 0.16) type = 'fan';
                else if (roll < 0.30) type = 'laser';
                else if (roll < 0.48) type = 'interceptor';
                else if (roll < 0.62) type = 'heavy';
            }

            if (wave >= 10 && i === count - 1) {
                type = Math.random() < 0.5 ? 'fan' : 'laser';
            }

            const y = PLAYER_BOUNDS.minY + 12 +
                Math.random() * (PLAYER_BOUNDS.maxY - PLAYER_BOUNDS.minY - 24);

            const difficulty = Math.min(1.55, 1 + (wave - 1) * 0.035);
            const speed = {
                basic: 78,
                interceptor: 125,
                heavy: 48,
                fan: 65,
                laser: 55,
            }[type];

            const hp = type === 'heavy' ? 3 : type === 'laser' ? 2 : 1;

            this.enemies.push({
                type,
                x: WIDTH + 20 + i * 36,
                y,
                baseY: y,
                age: 0,
                phase: Math.random() * Math.PI * 2,
                speed: speed * difficulty,
                hp,
                shootTimer: type === 'heavy'
                    ? 1.2 + Math.random()
                    : type === 'interceptor'
                        ? 2 + Math.random()
                        : type === 'fan'
                            ? 1.7 + Math.random() * 0.8
                            : type === 'laser'
                                ? 2.5 + Math.random()
                                : 2.2 + Math.random() * 1.2,
                laser: null,
            });
        }
    }

    spawnBurst(x, y, color, count = 10) {
        for (let i = 0; i < count; i++) {
            const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
            const speed = 45 + Math.random() * 120;
            this.particles.push({
                x,
                y,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                life: 0.35 + Math.random() * 0.2,
                color,
            });
        }
    }

    dropPowerup(x, y) {
        if (Math.random() > POWERUP_DROP_CHANCE) return;

        const roll = Math.random();
        let type;

        if (roll < 0.28) type = 'life';
        else if (roll < 0.64) type = 'spread';
        else if (roll < 0.82) type = 'laser';
        else type = 'shield';

        this.powerups.push({
            type,
            x,
            y,
            age: 0,
            life: 9,
            phase: Math.random() * Math.PI * 2,
            vx: -48,
        });
    }

    collectPowerup(powerup) {
        if (powerup.type === 'life') {
            this.lives = Math.min(MAX_LIVES, this.lives + 1);
            this.spawnBurst(powerup.x, powerup.y, '#ff5b9d', 16);
        } else if (powerup.type === 'spread') {
            this.weaponType = 'spread';
            this.weaponTimer = WEAPON_DURATION;
            this.spawnBurst(powerup.x, powerup.y, '#54eaff', 16);
        } else if (powerup.type === 'laser') {
            this.weaponType = 'laser';
            this.weaponTimer = WEAPON_DURATION;
            this.spawnBurst(powerup.x, powerup.y, '#c77bff', 16);
        } else if (powerup.type === 'shield') {
            this.shieldTimer = SHIELD_DURATION;
            this.spawnBurst(powerup.x, powerup.y, '#55aaff', 16);
        }
    }

    damageEnemy(e, amount = 1) {
        e.hp -= amount;

        if (e.hp <= 0) {
            const points = {
                basic: 100,
                interceptor: 150,
                heavy: 200,
                fan: 180,
                laser: 220,
            }[e.type] || 100;

            this.score += points;
            this.highScore = Math.max(this.highScore, this.score);

            const color = {
                basic: '#ff3b3b',
                interceptor: '#ff55dd',
                heavy: '#ff9900',
                fan: '#54eaff',
                laser: '#c77bff',
            }[e.type] || '#99fd47';

            this.spawnBurst(e.x, e.y, color, e.type === 'heavy' ? 18 : 12);
            this.dropPowerup(e.x, e.y);
            return true;
        }

        this.spawnBurst(e.x, e.y, '#ffcc00', 5);
        return false;
    }

    damagePlayer() {
        if (this.invulnTimer > 0 || this.shieldTimer > 0 || this.mode !== 'playing') return;

        this.lives -= 1;
        this.invulnTimer = 1.2;
        this.spawnBurst(this.playerPos.x, this.playerPos.y, '#ff3b3b', 16);

        if (this.lives <= 0) {
            this.lives = 0;
            this.mode = 'gameover';
            this.releaseDirections();
            this.highScore = Math.max(this.highScore, this.score);
        }
    }

    update(dt) {
        const clampedDt = Math.min(0.05, Math.max(0, dt));
        this.elapsed += clampedDt;

        if (this.mode !== 'playing') {
            this.renderFrame();
            return;
        }

        if (this.fireCooldown > 0) {
            this.fireCooldown = Math.max(0, this.fireCooldown - clampedDt);
        }

        if (this.invulnTimer > 0) {
            this.invulnTimer = Math.max(0, this.invulnTimer - clampedDt);
        }

        if (this.shieldTimer > 0) {
            this.shieldTimer = Math.max(0, this.shieldTimer - clampedDt);
        }

        if (this.weaponTimer > 0) {
            this.weaponTimer = Math.max(0, this.weaponTimer - clampedDt);
            if (this.weaponTimer <= 0) this.weaponType = 'normal';
        }

        if (this.playerLaser) {
            this.playerLaser.timer -= clampedDt;
            if (this.playerLaser.timer <= 0) this.playerLaser = null;
        }

        // Движение игрока
        let dx = Number(this.input.right) - Number(this.input.left);
        let dy = Number(this.input.down) - Number(this.input.up);
        const length = Math.hypot(dx, dy);

        if (length > 0) {
            dx /= length;
            dy /= length;
            this.playerPos.x += dx * this.playerSpeed * clampedDt;
            this.playerPos.y += dy * this.playerSpeed * clampedDt;
        }

        this.playerPos.x = Math.max(PLAYER_BOUNDS.minX, Math.min(PLAYER_BOUNDS.maxX, this.playerPos.x));
        this.playerPos.y = Math.max(PLAYER_BOUNDS.minY, Math.min(PLAYER_BOUNDS.maxY, this.playerPos.y));

        // Обычные и веерные пули игрока
        for (let i = this.playerBullets.length - 1; i >= 0; i--) {
            const b = this.playerBullets[i];
            b.x += b.vx * clampedDt;
            b.y += b.vy * clampedDt;

            if (b.x > WIDTH + 20 || b.y < -20 || b.y > HEIGHT + 20) {
                this.playerBullets.splice(i, 1);
            }
        }

        // Луч лазерного оружия игрока
        if (this.playerLaser) {
            for (let i = this.enemies.length - 1; i >= 0; i--) {
                const e = this.enemies[i];
                if (e.x < this.playerPos.x || Math.abs(e.y - this.playerPos.y) > 15) continue;

                const destroyed = this.damageEnemy(e, 1);
                if (destroyed) this.enemies.splice(i, 1);
            }
        }

        // Враги
        for (let i = this.enemies.length - 1; i >= 0; i--) {
            const e = this.enemies[i];
            e.age += clampedDt;

            if (e.type === 'basic') {
                e.x -= e.speed * clampedDt;
                e.y = e.baseY + Math.sin(e.age * 2.8 + e.phase) * 24;
            } else if (e.type === 'interceptor') {
                const dxToPlayer = this.playerPos.x - e.x;
                const dyToPlayer = this.playerPos.y - e.y;
                const len = Math.hypot(dxToPlayer, dyToPlayer) || 1;
                const targetX = (dxToPlayer / len) * e.speed;
                const targetY = (dyToPlayer / len) * e.speed;
                const turn = 1 - Math.exp(-2.8 * clampedDt);

                if (e.vx === undefined) e.vx = -e.speed;
                if (e.vy === undefined) e.vy = 0;

                e.vx += (targetX - e.vx) * turn;
                e.vy += (targetY - e.vy) * turn;
                e.x += e.vx * clampedDt;
                e.y += e.vy * clampedDt;
            } else if (e.type === 'heavy') {
                e.x -= e.speed * clampedDt;
                e.y = e.baseY + Math.sin(e.age * 1.5 + e.phase) * 12;
            } else if (e.type === 'fan') {
                e.x -= e.speed * clampedDt;
                e.y = e.baseY + Math.sin(e.age * 2.1 + e.phase) * 28;
            } else if (e.type === 'laser') {
                e.x -= e.speed * clampedDt;
                e.y = e.baseY + Math.sin(e.age * 1.2 + e.phase) * 10;
            }

            e.y = Math.max(PLAYER_BOUNDS.minY, Math.min(PLAYER_BOUNDS.maxY, e.y));

            // Подготовка и выстрел лазерного врага
            if (e.type === 'laser' && e.laser) {
                e.laser.timer -= clampedDt;

                if (e.laser.phase === 'warning' && e.laser.timer <= 0) {
                    e.laser.phase = 'fire';
                    e.laser.timer = 0.38;
                    e.laser.hit = false;
                } else if (e.laser.phase === 'fire') {
                    const endX = e.x + Math.cos(e.laser.angle) * 560;
                    const endY = e.y + Math.sin(e.laser.angle) * 560;

                    if (!e.laser.hit && pointToSegmentDistance(
                        this.playerPos.x,
                        this.playerPos.y,
                        e.x,
                        e.y,
                        endX,
                        endY
                    ) < 11) {
                        this.damagePlayer();
                        e.laser.hit = true;
                    }

                    if (e.laser.timer <= 0) {
                        e.laser = null;
                        e.shootTimer = 2.8 + Math.random() * 0.8;
                    }
                }
            }

            // Таймеры атак
            if (e.type === 'laser' && !e.laser) {
                e.shootTimer -= clampedDt;

                if (e.shootTimer <= 0) {
                    const angle = Math.atan2(this.playerPos.y - e.y, this.playerPos.x - e.x);
                    e.laser = {
                        phase: 'warning',
                        timer: 0.85,
                        angle,
                        hit: false,
                    };
                }
            } else if (e.type !== 'laser') {
                e.shootTimer -= clampedDt;

                if (e.shootTimer <= 0) {
                    if (e.type === 'fan') {
                        e.shootTimer = 1.8 + Math.random() * 0.7;
                        const baseAngle = Math.atan2(
                            this.playerPos.y - e.y,
                            this.playerPos.x - e.x
                        );
                        const spreadAngles = [-0.55, -0.28, 0, 0.28, 0.55];

                        spreadAngles.forEach((offset) => {
                            const angle = baseAngle + offset;
                            const speed = 175;
                            this.enemyBullets.push({
                                x: e.x - 10,
                                y: e.y,
                                vx: Math.cos(angle) * speed,
                                vy: Math.sin(angle) * speed,
                            });
                        });
                    } else {
                        e.shootTimer = e.type === 'heavy'
                            ? 1.5 + Math.random() * 0.5
                            : e.type === 'interceptor'
                                ? 2.2 + Math.random() * 0.6
                                : 2.6 + Math.random() * 1.1;

                        const dxToPlayer = this.playerPos.x - e.x;
                        const dyToPlayer = this.playerPos.y - e.y;
                        const len = Math.hypot(dxToPlayer, dyToPlayer) || 1;
                        const bulletSpeed = e.type === 'heavy' ? 165 : 195;

                        this.enemyBullets.push({
                            x: e.x - 10,
                            y: e.y,
                            vx: (dxToPlayer / len) * bulletSpeed,
                            vy: (dyToPlayer / len) * bulletSpeed,
                        });
                    }
                }
            }

            // Попадания пуль игрока
            let destroyed = false;

            for (let j = this.playerBullets.length - 1; j >= 0; j--) {
                const b = this.playerBullets[j];
                const hitRadius = e.type === 'heavy' ? 22 : 18;

                if (Math.hypot(b.x - e.x, b.y - e.y) < hitRadius) {
                    this.playerBullets.splice(j, 1);
                    destroyed = this.damageEnemy(e, 1);
                    break;
                }
            }

            if (destroyed) {
                this.enemies.splice(i, 1);
                continue;
            }

            // Столкновение с игроком
            const collisionRadius = e.type === 'heavy' ? 24 : 19;

            if (Math.hypot(e.x - this.playerPos.x, e.y - this.playerPos.y) < collisionRadius) {
                this.enemies.splice(i, 1);
                this.spawnBurst(e.x, e.y, '#ffaa00', 10);
                this.damagePlayer();
                continue;
            }

            if (e.x < -30) {
                this.enemies.splice(i, 1);
            }
        }

        // Переход к следующей волне
        if (this.enemies.length === 0) {
            this.spawnTimer -= clampedDt;

            if (this.spawnTimer <= 0) {
                this.wave++;
                this.spawnEnemyWave();
                this.spawnTimer = 2.4;
            }
        } else {
            this.spawnTimer = 2.4;
        }

        // Пули врагов
        for (let i = this.enemyBullets.length - 1; i >= 0; i--) {
            const eb = this.enemyBullets[i];
            eb.x += eb.vx * clampedDt;
            eb.y += eb.vy * clampedDt;

            let intercepted = false;

            for (let j = this.playerBullets.length - 1; j >= 0; j--) {
                const pb = this.playerBullets[j];

                if (Math.hypot(pb.x - eb.x, pb.y - eb.y) < 12) {
                    this.playerBullets.splice(j, 1);
                    intercepted = true;
                    this.score += 25;
                    this.spawnBurst(eb.x, eb.y, '#ffcc00', 6);
                    break;
                }
            }

            if (intercepted) {
                this.enemyBullets.splice(i, 1);
                continue;
            }

            if (Math.hypot(eb.x - this.playerPos.x, eb.y - this.playerPos.y) < 15) {
                this.enemyBullets.splice(i, 1);
                this.damagePlayer();
                continue;
            }

            if (eb.x < -20 || eb.x > WIDTH + 20 || eb.y < -20 || eb.y > HEIGHT + 20) {
                this.enemyBullets.splice(i, 1);
            }
        }

        // Усилители
        for (let i = this.powerups.length - 1; i >= 0; i--) {
            const p = this.powerups[i];
            p.age += clampedDt;
            p.life -= clampedDt;
            p.x += p.vx * clampedDt;
            p.y += Math.sin(p.age * 3 + p.phase) * 12 * clampedDt;

            if (Math.hypot(p.x - this.playerPos.x, p.y - this.playerPos.y) < 21) {
                this.collectPowerup(p);
                this.powerups.splice(i, 1);
                continue;
            }

            if (p.life <= 0 || p.x < -24) {
                this.powerups.splice(i, 1);
            }
        }

        // Частицы
        for (let i = this.particles.length - 1; i >= 0; i--) {
            const p = this.particles[i];
            p.x += p.vx * clampedDt;
            p.y += p.vy * clampedDt;
            p.life -= clampedDt;

            if (p.life <= 0) {
                this.particles.splice(i, 1);
            }
        }

        this.renderFrame();
    }

    drawSplinePath(ctx, points, strokeStyle, dash = []) {
        ctx.save();
        ctx.strokeStyle = strokeStyle;
        ctx.lineWidth = 1.5;
        ctx.setLineDash(dash);
        ctx.beginPath();

        points.forEach((pt, idx) => {
            if (idx === 0) ctx.moveTo(pt.x, pt.y);
            else ctx.lineTo(pt.x, pt.y);
        });

        ctx.stroke();
        ctx.restore();
    }

    drawPlayerShip(ctx, x, y, blink) {
        if (blink) return;

        ctx.save();
        ctx.translate(x, y);

        if (this.shieldTimer > 0) {
            const pulse = 1 + Math.sin(this.elapsed * 12) * 0.06;
            ctx.strokeStyle = '#55aaff';
            ctx.fillStyle = 'rgba(60, 150, 255, 0.12)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.ellipse(0, 0, 23 * pulse, 19 * pulse, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
        }

        ctx.strokeStyle = this.weaponType === 'laser'
            ? '#c77bff'
            : this.weaponType === 'spread'
                ? '#54eaff'
                : '#99fd47';
        ctx.fillStyle = '#1b3b12';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(14, 0);
        ctx.lineTo(-10, -10);
        ctx.lineTo(-5, 0);
        ctx.lineTo(-10, 10);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
    }

    drawEnemyShip(ctx, e) {
        ctx.save();
        ctx.translate(e.x, e.y);
        ctx.lineWidth = 2;

        if (e.type === 'interceptor') {
            ctx.strokeStyle = '#ff55dd';
            ctx.fillStyle = '#42113c';
            ctx.beginPath();
            ctx.moveTo(-14, 0);
            ctx.lineTo(7, -7);
            ctx.lineTo(2, 0);
            ctx.lineTo(7, 7);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();

            ctx.beginPath();
            ctx.moveTo(2, -4);
            ctx.lineTo(12, -12);
            ctx.moveTo(2, 4);
            ctx.lineTo(12, 12);
            ctx.stroke();
        } else if (e.type === 'heavy') {
            ctx.strokeStyle = '#ff9900';
            ctx.fillStyle = '#47220b';
            ctx.beginPath();
            ctx.moveTo(-16, 0);
            ctx.lineTo(-8, -13);
            ctx.lineTo(10, -11);
            ctx.lineTo(16, 0);
            ctx.lineTo(10, 11);
            ctx.lineTo(-8, 13);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = '#ffcc00';
            ctx.fillRect(-5, -4, 7, 8);
            ctx.fillStyle = '#ff3b3b';
            ctx.fillRect(-17, -3, 5, 6);
        } else if (e.type === 'fan') {
            ctx.strokeStyle = '#54eaff';
            ctx.fillStyle = '#103c49';
            ctx.beginPath();
            ctx.moveTo(-14, 0);
            ctx.lineTo(-5, -12);
            ctx.lineTo(8, -8);
            ctx.lineTo(14, 0);
            ctx.lineTo(8, 8);
            ctx.lineTo(-5, 12);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();

            ctx.strokeStyle = '#54eaff';
            ctx.beginPath();
            ctx.moveTo(-4, -5);
            ctx.lineTo(5, 0);
            ctx.lineTo(-4, 5);
            ctx.stroke();
        } else if (e.type === 'laser') {
            ctx.strokeStyle = '#c77bff';
            ctx.fillStyle = '#301443';
            ctx.beginPath();
            ctx.moveTo(-15, 0);
            ctx.lineTo(-5, -12);
            ctx.lineTo(11, -7);
            ctx.lineTo(15, 0);
            ctx.lineTo(11, 7);
            ctx.lineTo(-5, 12);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = '#e6b5ff';
            ctx.fillRect(-13, -3, 6, 6);
            ctx.fillRect(4, -3, 6, 6);
        } else {
            ctx.strokeStyle = '#ff3b3b';
            ctx.fillStyle = '#3b0b0b';
            const pulse = Math.sin(this.elapsed * 10 + e.phase) * 2;
            ctx.beginPath();
            ctx.moveTo(-12, 0);
            ctx.lineTo(8, -10 - pulse * 0.4);
            ctx.lineTo(4, 0);
            ctx.lineTo(8, 10 + pulse * 0.4);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
        }

        ctx.restore();

        // Прицел лазерного врага
        if (e.type === 'laser' && e.laser) {
            const endX = e.x + Math.cos(e.laser.angle) * 560;
            const endY = e.y + Math.sin(e.laser.angle) * 560;

            ctx.save();
            ctx.beginPath();
            ctx.moveTo(e.x, e.y);
            ctx.lineTo(endX, endY);

            if (e.laser.phase === 'warning') {
                ctx.strokeStyle = `rgba(255, 70, 70, ${0.35 + Math.sin(this.elapsed * 22) * 0.2})`;
                ctx.lineWidth = 2;
                ctx.setLineDash([6, 5]);
            } else {
                ctx.strokeStyle = '#ff3b3b';
                ctx.lineWidth = 7;
                ctx.shadowColor = '#ff3b3b';
                ctx.shadowBlur = 12;
            }

            ctx.stroke();
            ctx.restore();
        }
    }

    drawPowerup(ctx, p) {
        const colors = {
            life: '#ff5b9d',
            spread: '#54eaff',
            laser: '#c77bff',
            shield: '#55aaff',
        };

        const labels = {
            life: '+1',
            spread: 'F',
            laser: 'L',
            shield: 'S',
        };

        const color = colors[p.type] || '#ffffff';
        const pulse = 1 + Math.sin(this.elapsed * 8 + p.phase) * 0.08;

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.scale(pulse, pulse);

        ctx.shadowColor = color;
        ctx.shadowBlur = 12;
        ctx.fillStyle = 'rgba(10, 15, 25, 0.9)';
        ctx.strokeStyle = color;
        ctx.lineWidth = 2;

        ctx.beginPath();
        ctx.arc(0, 0, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.shadowBlur = 0;
        ctx.fillStyle = color;
        ctx.font = 'bold 12px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(labels[p.type], 0, 1);
        ctx.restore();
    }

    renderFrame() {
        const ctx = this.ctx;

        ctx.fillStyle = '#07080c';
        ctx.fillRect(0, 0, WIDTH, HEIGHT);

        // Сетка
        ctx.strokeStyle = 'rgba(255, 59, 59, 0.11)';
        ctx.lineWidth = 1;

        for (let x = 0; x <= WIDTH; x += 32) {
            ctx.beginPath();
            ctx.moveTo(x, 36);
            ctx.lineTo(x, HEIGHT);
            ctx.stroke();
        }

        for (let y = 36; y <= HEIGHT; y += 32) {
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(WIDTH, y);
            ctx.stroke();
        }

        if (this.showSplinesOverlay) {
            this.sampledPlayerSplines.forEach((pts) => {
                this.drawSplinePath(ctx, pts, 'rgba(153, 253, 71, 0.16)', [4, 4]);
            });

            this.sampledEnemySplines.forEach((pts) => {
                this.drawSplinePath(ctx, pts, 'rgba(255, 59, 59, 0.2)', [3, 5]);
            });
        }

        // HUD
        ctx.fillStyle = '#120608';
        ctx.fillRect(0, 0, WIDTH, 34);
        ctx.strokeStyle = '#ff3b3b';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, 34);
        ctx.lineTo(WIDTH, 34);
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 14px monospace';
        ctx.textBaseline = 'middle';
        ctx.textAlign = 'left';
        ctx.fillText(`SCORE ${String(this.score).padStart(5, '0')}`, 14, 18);

        ctx.fillStyle = '#ffcc00';
        ctx.fillText(`HI ${String(this.highScore).padStart(5, '0')}`, 185, 18);

        ctx.fillStyle = '#99fd47';
        ctx.fillText(`LIVES ${'♦'.repeat(Math.max(0, this.lives))}`, 365, 18);

        if (this.mode === 'playing') {
            ctx.fillStyle = '#ff3b3b';
            ctx.fillText(`WAVE ${this.wave}`, 265, 18);
        }

        if (this.mode === 'menu') {
            ctx.textAlign = 'center';
            ctx.fillStyle = '#ff3b3b';
            ctx.font = 'bold 28px monospace';
            ctx.fillText('ATARI // FREE BLASTER', WIDTH / 2, 82);

            ctx.fillStyle = '#cccccc';
            ctx.font = '13px monospace';
            ctx.fillText('ARROWS / WASD: MOVE   FIRE / ENTER: CONFIRM', WIDTH / 2, 114);

            const options = [
                'START GAME',
                `SPLINES: ${this.showSplinesOverlay ? 'VISIBLE' : 'HIDDEN'}`,
                'RESET SCORE',
            ];

            options.forEach((label, idx) => {
                const selected = this.menuIndex === idx;
                const y = 175 + idx * 44;

                ctx.fillStyle = selected ? 'rgba(255, 59, 59, 0.22)' : 'rgba(255, 255, 255, 0.03)';
                ctx.fillRect(WIDTH / 2 - 145, y - 18, 290, 34);

                ctx.strokeStyle = selected ? '#99fd47' : '#333333';
                ctx.strokeRect(WIDTH / 2 - 145, y - 18, 290, 34);

                ctx.fillStyle = selected ? '#99fd47' : '#e5e5e5';
                ctx.font = 'bold 16px monospace';
                ctx.fillText(`${selected ? '► ' : '  '}${label}`, WIDTH / 2, y);
            });

            ctx.textAlign = 'left';
            this.texture.needsUpdate = true;
            return;
        }

        // Пули игрока
        this.playerBullets.forEach((b) => {
            ctx.fillStyle = this.weaponType === 'spread' ? '#54eaff' : '#99fd47';
            ctx.fillRect(b.x - 6, b.y - 2, 12, 4);
        });

        // Лазер игрока
        if (this.playerLaser) {
            ctx.save();
            ctx.strokeStyle = '#c77bff';
            ctx.lineWidth = 8;
            ctx.shadowColor = '#c77bff';
            ctx.shadowBlur = 14;
            ctx.beginPath();
            ctx.moveTo(this.playerPos.x + 12, this.playerPos.y);
            ctx.lineTo(WIDTH, this.playerPos.y);
            ctx.stroke();
            ctx.restore();
        }

        // Пули врагов
        ctx.fillStyle = '#ffcc00';
        this.enemyBullets.forEach((eb) => {
            ctx.beginPath();
            ctx.arc(eb.x, eb.y, 4, 0, Math.PI * 2);
            ctx.fill();
        });

        // Усилители
        this.powerups.forEach((p) => this.drawPowerup(ctx, p));

        // Враги
        this.enemies.forEach((e) => this.drawEnemyShip(ctx, e));

        // Игрок
        const blink = this.invulnTimer > 0 && Math.floor(this.invulnTimer * 16) % 2 === 0;
        this.drawPlayerShip(ctx, this.playerPos.x, this.playerPos.y, blink);

        // Индикатор активного оружия
        if (this.weaponTimer > 0) {
            const label = this.weaponType === 'spread' ? 'SPREAD' : 'LASER';
            ctx.fillStyle = this.weaponType === 'spread' ? '#54eaff' : '#c77bff';
            ctx.font = 'bold 11px monospace';
            ctx.textAlign = 'left';
            ctx.fillText(`${label} ${this.weaponTimer.toFixed(1)}s`, 12, HEIGHT - 12);
        }

        // Индикатор щита
        if (this.shieldTimer > 0) {
            ctx.fillStyle = '#55aaff';
            ctx.font = 'bold 11px monospace';
            ctx.textAlign = 'right';
            ctx.fillText(`SHIELD ${this.shieldTimer.toFixed(1)}s`, WIDTH - 12, HEIGHT - 12);
        }

        // Частицы
        this.particles.forEach((p) => {
            ctx.fillStyle = p.color;
            ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
        });

        if (this.mode === 'gameover') {
            ctx.fillStyle = 'rgba(0, 0, 0, 0.72)';
            ctx.fillRect(64, 118, WIDTH - 128, 148);
            ctx.strokeStyle = '#ff3b3b';
            ctx.strokeRect(64, 118, WIDTH - 128, 148);

            ctx.textAlign = 'center';
            ctx.fillStyle = '#ff3b3b';
            ctx.font = 'bold 26px monospace';
            ctx.fillText('GAME OVER', WIDTH / 2, 160);

            ctx.fillStyle = '#ffffff';
            ctx.font = '15px monospace';
            ctx.fillText(`FINAL SCORE: ${this.score}`, WIDTH / 2, 196);

            ctx.fillStyle = '#99fd47';
            ctx.font = '13px monospace';
            ctx.fillText('PRESS FIRE / ENTER FOR MENU', WIDTH / 2, 232);
            ctx.textAlign = 'left';
        }

        this.texture.needsUpdate = true;
    }

    dispose() {
        this.texture.dispose();
    }
}

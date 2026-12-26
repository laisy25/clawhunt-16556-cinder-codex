import * as pc from 'playcanvas';
import { cardName, enemyDef } from '../core/index.js';
import {
  makeBackdropCanvas,
  makeCardBackCanvas,
  makeCardCanvas,
  makeEnemyCanvas,
  makeTableCanvas
} from './art.js';

const CAMERA_STATES = {
  title: { position: [0, 7.1, 10.4], lookAt: [0, 2.05, 0] },
  map: { position: [0, 8.3, 10.7], lookAt: [0, 1.15, 0] },
  combat: { position: [0, 5.35, 8.9], lookAt: [0, 1.55, 0] },
  overlay: { position: [0, 6.4, 9.8], lookAt: [0, 1.7, 0] }
};

function cardMaterialKey(card) {
  return `${card.id}|${card.upgraded ? 1 : 0}`;
}

export class BoardScene {
  constructor(canvas, handlers = {}) {
    this.canvas = canvas;
    this.handlers = handlers;
    this.cardEntities = new Map();
    this.enemyEntities = new Map();
    this.cardMaterials = new Map();
    this.enemyMaterials = new Map();
    this.hoveredCardUid = null;
    this.hoveredEnemyUid = null;
    this.currentScreen = 'title';
    this.run = null;
    this.onFrame = null;
    this.cameraTransition = 1;

    this.app = new pc.Application(canvas, {});
    this.app.setCanvasFillMode(pc.FILLMODE_FILL_WINDOW);
    this.app.setCanvasResolution(pc.RESOLUTION_AUTO);
    this.app.start();

    this.camera = new pc.Entity('main-camera');
    this.camera.addComponent('camera', {
      clearColor: new pc.Color(0.012, 0.014, 0.024),
      fov: 45,
      nearClip: 0.1,
      farClip: 120
    });
    this.app.root.addChild(this.camera);
    this.cameraPos = new pc.Vec3();
    this.cameraTargetPos = new pc.Vec3();
    this.lookPos = new pc.Vec3();
    this.lookTarget = new pc.Vec3();

    const keyLight = new pc.Entity('key-light');
    keyLight.addComponent('light', {
      type: 'directional',
      color: new pc.Color(1.0, 0.82, 0.58),
      intensity: 1.35
    });
    keyLight.setEulerAngles(48, 28, 0);
    this.app.root.addChild(keyLight);

    const fillLight = new pc.Entity('fill-light');
    fillLight.addComponent('light', {
      type: 'directional',
      color: new pc.Color(0.35, 0.48, 0.95),
      intensity: 0.5
    });
    fillLight.setEulerAngles(310, 205, 0);
    this.app.root.addChild(fillLight);

    this.staticRoot = new pc.Entity('static');
    this.app.root.addChild(this.staticRoot);
    this.cardsRoot = new pc.Entity('cards');
    this.app.root.addChild(this.cardsRoot);
    this.enemiesRoot = new pc.Entity('enemies');
    this.app.root.addChild(this.enemiesRoot);
    this.titleRoot = new pc.Entity('title-display');
    this.app.root.addChild(this.titleRoot);

    this.buildEnvironment();
    this.buildTitleDisplay();
    this.buildEmbers();
    this.bindPointer();

    this.setScreen('title', true);
    this.app.on('update', (dt) => this.update(dt));
  }

  textureFromCanvas(canvas) {
    const texture = new pc.Texture(this.app.graphicsDevice, {
      width: canvas.width,
      height: canvas.height,
      format: pc.PIXELFORMAT_RGBA8,
      mipmaps: true,
      minFilter: pc.FILTER_LINEAR_MIPMAP_LINEAR,
      magFilter: pc.FILTER_LINEAR,
      addressU: pc.ADDRESS_CLAMP_TO_EDGE,
      addressV: pc.ADDRESS_CLAMP_TO_EDGE,
      srgb: true
    });
    texture.setSource(canvas);
    return texture;
  }

  litMaterial(texture, options = {}) {
    const material = new pc.StandardMaterial();
    material.diffuseMap = texture;
    material.emissiveMap = texture;
    material.emissive = new pc.Color(
      options.emissive?.[0] ?? 0.28,
      options.emissive?.[1] ?? 0.22,
      options.emissive?.[2] ?? 0.16
    );
    material.useLighting = true;
    material.useMetalness = false;
    material.update();
    return material;
  }

  unlitMaterial(texture, options = {}) {
    const material = new pc.StandardMaterial();
    material.useLighting = false;
    material.diffuseMap = texture;
    material.emissiveMap = texture;
    material.emissive = new pc.Color(
      options.emissive?.[0] ?? 0.85,
      options.emissive?.[1] ?? 0.85,
      options.emissive?.[2] ?? 0.85
    );
    material.useMetalness = false;
    material.update();
    return material;
  }

  buildEnvironment() {
    // Backdrop: a wide unlit plane behind the tabletop.
    const backdropTex = this.textureFromCanvas(makeBackdropCanvas());
    const backdropMat = this.unlitMaterial(backdropTex);
    const backdrop = new pc.Entity('backdrop');
    backdrop.addComponent('render', { type: 'plane', material: backdropMat });
    backdrop.setLocalScale(36, 1, 22);
    backdrop.setPosition(0, 5.6, -9.5);
    backdrop.setEulerAngles(90, 0, 0);
    this.staticRoot.addChild(backdrop);

    // Tabletop: plane primitive lies in XZ with its normal along +Y.
    const tableTex = this.textureFromCanvas(makeTableCanvas());
    const tableMat = this.litMaterial(tableTex, { emissive: [0.18, 0.13, 0.08] });
    const table = new pc.Entity('tabletop');
    table.addComponent('render', { type: 'plane', material: tableMat });
    table.setLocalScale(32, 1, 19);
    table.setPosition(0, 0, 0);
    this.staticRoot.addChild(table);
  }

  buildTitleDisplay() {
    this.titleMat = this.litMaterial(this.textureFromCanvas(makeCardBackCanvas()), {
      emissive: [0.38, 0.28, 0.18]
    });
    for (let i = 0; i < 5; i++) {
      const card = new pc.Entity(`title-card-${i}`);
      card.addComponent('render', { type: 'plane', material: this.titleMat });
      const offset = i - 2;
      card.setLocalScale(1.02, 1, 1.44);
      card.setPosition(offset * 1.02, 1.4 - Math.abs(offset) * 0.035, 2.1 - Math.abs(offset) * 0.06);
      card.setEulerAngles(68, 0, offset * -3.2);
      this.titleRoot.addChild(card);
    }
    this.titleRoot.enabled = true;
  }

  buildEmbers() {
    this.emberMat = new pc.StandardMaterial();
    this.emberMat.useLighting = false;
    this.emberMat.diffuse = new pc.Color(0, 0, 0);
    this.emberMat.emissive = new pc.Color(1.0, 0.43, 0.13);
    this.emberMat.update();
    this.emberEntities = [];
    let seed = 9165;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let i = 0; i < 42; i++) {
      const ember = new pc.Entity(`ember-${i}`);
      ember.addComponent('render', { type: 'box', material: this.emberMat });
      const size = 0.025 + rand() * 0.055;
      ember.setLocalScale(size, size, size);
      const start = {
        x: (rand() - 0.5) * 18,
        y: 0.3 + rand() * 8,
        z: -7 + rand() * 11,
        speed: 0.05 + rand() * 0.14,
        phase: rand() * Math.PI * 2
      };
      ember.setPosition(start.x, start.y, start.z);
      this.staticRoot.addChild(ember);
      this.emberEntities.push({ entity: ember, ...start });
    }
  }

  bindPointer() {
    const toLocal = (event) => {
      const rect = this.canvas.getBoundingClientRect();
      return { x: event.clientX - rect.left, y: event.clientY - rect.top };
    };
    this.canvas.addEventListener('pointermove', (event) => {
      const point = toLocal(event);
      this.updatePointer(point.x, point.y);
    });
    this.canvas.addEventListener('pointerdown', (event) => {
      const point = toLocal(event);
      this.updatePointer(point.x, point.y);
      if (this.hoveredCardUid) {
        this.handlers.onCardClick?.(this.hoveredCardUid);
      } else if (this.hoveredEnemyUid) {
        this.handlers.onEnemyClick?.(this.hoveredEnemyUid);
      }
    });
    this.canvas.addEventListener('pointerleave', () => {
      this.hoveredCardUid = null;
      this.hoveredEnemyUid = null;
      this.canvas.style.cursor = 'default';
    });
  }

  updatePointer(x, y) {
    const cards = [...this.cardEntities.values()].reverse();
    let cardUid = null;
    for (const entry of cards) {
      const rect = this.projectEntityRect(entry.entity);
      if (rect && x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h) {
        cardUid = entry.uid;
        break;
      }
    }
    let enemyUid = null;
    if (!cardUid) {
      for (const entry of [...this.enemyEntities.values()].reverse()) {
        const rect = this.projectEntityRect(entry.entity);
        if (rect && x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h) {
          enemyUid = entry.uid;
          break;
        }
      }
    }
    this.hoveredCardUid = cardUid;
    this.hoveredEnemyUid = enemyUid;
    this.canvas.style.cursor = cardUid || enemyUid ? 'pointer' : 'default';
  }

  setScreen(screen, instant = false) {
    const state = screen === 'title' ? 'title'
      : screen === 'map' ? 'map'
        : screen === 'combat' ? 'combat'
          : 'overlay';
    this.currentScreen = screen;
    const config = CAMERA_STATES[state];
    const sameTarget =
      Math.abs(this.cameraTargetPos.x - config.position[0]) < 0.001 &&
      Math.abs(this.cameraTargetPos.y - config.position[1]) < 0.001 &&
      Math.abs(this.cameraTargetPos.z - config.position[2]) < 0.001;
    if (sameTarget && !instant) return;
    this.cameraTargetPos.set(...config.position);
    this.lookTarget.set(...config.lookAt);
    if (instant) {
      this.cameraPos.copy(this.cameraTargetPos);
      this.lookPos.copy(this.lookTarget);
      this.cameraTransition = 1;
      this.applyCamera();
    } else {
      this.cameraTransition = 0;
    }
  }

  applyCamera() {
    this.camera.setPosition(this.cameraPos.x, this.cameraPos.y, this.cameraPos.z);
    this.camera.lookAt(this.lookPos);
  }

  clearDynamic() {
    for (const child of [...this.cardsRoot.children]) child.destroy();
    for (const child of [...this.enemiesRoot.children]) child.destroy();
    this.cardEntities.clear();
    this.enemyEntities.clear();
    this.enemyMaterials.clear();
    this.hoveredCardUid = null;
    this.hoveredEnemyUid = null;
  }

  renderState(run) {
    this.run = run;
    const screen = run ? run.screen : 'title';
    this.setScreen(screen);
    this.clearDynamic();
    this.titleRoot.enabled = !run;

    if (!run || screen !== 'combat' || !run.combat) return;

    const combat = run.combat;
    const hand = combat.hand;
    const n = hand.length;
    const spacing = n <= 1 ? 0 : Math.min(0.88, 7.3 / (n - 1));
    hand.forEach((card, index) => {
      const entity = new pc.Entity(`card-${card.uid}`);
      entity.addComponent('render', {
        type: 'plane',
        material: this.getCardMaterial(card.id, card.upgraded)
      });
      const offset = index - (n - 1) / 2;
      const norm = n <= 1 ? 0 : Math.abs(offset) / ((n - 1) / 2);
      const baseX = offset * spacing;
      const baseY = 1.5 - norm * 0.12;
      const baseZ = 3.02 + norm * 0.1 + index * 0.002;
      entity.setLocalScale(0.86, 1, 1.21);
      entity.setPosition(baseX, baseY, baseZ);
      entity.setEulerAngles(68, 0, 0);
      this.cardsRoot.addChild(entity);
      this.cardEntities.set(card.uid, {
        uid: card.uid,
        card,
        entity,
        baseX,
        baseY,
        baseZ,
        baseScale: new pc.Vec3(0.86, 1, 1.21)
      });
    });

    const alive = combat.enemies.filter((enemy) => enemy.alive);
    const count = alive.length;
    const xs = count <= 1 ? [0] : count === 2 ? [-1.5, 1.5] : count === 3 ? [-2.5, 0, 2.5] : alive.map((_, i) => -3.2 + (i * 6.4) / Math.max(1, count - 1));
    alive.forEach((enemy, index) => {
      const def = enemyDef(enemy.id);
      const boss = !!def.boss;
      const elite = !!def.elite;
      const scale = boss ? 2.85 : elite ? 2.2 : 1.82;
      const entity = new pc.Entity(`enemy-${enemy.uid}`);
      const material = new pc.StandardMaterial();
      const texture = this.textureFromCanvas(makeEnemyCanvas(enemy.id));
      material.diffuseMap = texture;
      material.emissiveMap = texture;
      material.emissive = new pc.Color(0.34, 0.31, 0.28);
      material.useLighting = true;
      material.useMetalness = false;
      material.update();
      entity.addComponent('render', { type: 'plane', material });
      entity.setLocalScale(scale, 1, scale);
      entity.setPosition(xs[index] || 0, boss ? 3.25 : 3.12, boss ? -1.0 : -1.4);
      entity.setEulerAngles(77, 0, 0);
      this.enemiesRoot.addChild(entity);
      this.enemyEntities.set(enemy.uid, { uid: enemy.uid, entity, material, enemy });
      this.enemyMaterials.set(enemy.uid, material);
      this.refreshEnemyHighlight(enemy.uid, combat.targetUid === enemy.uid);
    });
  }

  refreshEnemyHighlight(uid, selected) {
    const material = this.enemyMaterials.get(uid);
    if (!material) return;
    material.emissive = selected
      ? new pc.Color(0.95, 0.58, 0.22)
      : new pc.Color(0.34, 0.31, 0.28);
    material.update();
  }

  getCardMaterial(id, upgraded) {
    const key = `${id}|${upgraded ? 1 : 0}`;
    if (!this.cardMaterials.has(key)) {
      this.cardMaterials.set(
        key,
        this.litMaterial(this.textureFromCanvas(makeCardCanvas({ id, upgraded })), {
          emissive: [0.27, 0.22, 0.16]
        })
      );
    }
    return this.cardMaterials.get(key);
  }

  update(dt) {
    if (this.cameraTransition < 1) {
      this.cameraTransition = Math.min(1, this.cameraTransition + dt * 3.2);
      const a = 1 - Math.exp(-dt * 7);
      this.cameraPos.x += (this.cameraTargetPos.x - this.cameraPos.x) * a;
      this.cameraPos.y += (this.cameraTargetPos.y - this.cameraPos.y) * a;
      this.cameraPos.z += (this.cameraTargetPos.z - this.cameraPos.z) * a;
      this.lookPos.x += (this.lookTarget.x - this.lookPos.x) * a;
      this.lookPos.y += (this.lookTarget.y - this.lookPos.y) * a;
      this.lookPos.z += (this.lookTarget.z - this.lookPos.z) * a;
      this.applyCamera();
    }

    for (const ember of this.emberEntities) {
      ember.y += ember.speed * dt;
      if (ember.y > 8.6) ember.y = 0.2;
      const wobble = Math.sin(performance.now() * 0.0008 + ember.phase) * 0.15;
      ember.entity.setPosition(ember.x + wobble, ember.y, ember.z);
    }

    for (const entry of this.cardEntities.values()) {
      const hovered = entry.uid === this.hoveredCardUid;
      if (hovered) {
        entry.entity.setPosition(entry.baseX, entry.baseY + 0.3, entry.baseZ + 0.34);
        entry.entity.setLocalScale(entry.baseScale.x * 1.08, 1, entry.baseScale.z * 1.08);
      } else {
        entry.entity.setPosition(entry.baseX, entry.baseY, entry.baseZ);
        entry.entity.setLocalScale(entry.baseScale.x, 1, entry.baseScale.z);
      }
    }

    for (const entry of this.enemyEntities.values()) {
      const hovered = entry.uid === this.hoveredEnemyUid;
      const selected = this.run?.combat?.targetUid === entry.uid;
      const def = enemyDef(entry.enemy.id);
      const baseScale = def.boss ? 2.85 : def.elite ? 2.2 : 1.82;
      const scale = hovered ? baseScale * 1.04 : baseScale;
      entry.entity.setLocalScale(scale, 1, scale);
      if (selected || hovered) {
        entry.material.emissive = selected
          ? new pc.Color(0.95, 0.58, 0.22)
          : new pc.Color(0.55, 0.47, 0.36);
        entry.material.update();
      } else {
        entry.material.emissive = new pc.Color(0.34, 0.31, 0.28);
        entry.material.update();
      }
    }

    this.onFrame?.();
  }

  projectWorld(world) {
    const width = this.canvas.clientWidth || 1;
    const height = this.canvas.clientHeight || 1;
    return this.camera.camera.worldToScreen(world, undefined, width, height);
  }

  projectEntityRect(entity) {
    const scale = entity.getLocalScale();
    const matrix = entity.getWorldTransform();
    const halfWidth = scale.x / 2;
    const halfHeight = scale.z / 2;
    const corners = [
      [-halfWidth, 0, -halfHeight],
      [halfWidth, 0, -halfHeight],
      [halfWidth, 0, halfHeight],
      [-halfWidth, 0, halfHeight]
    ];
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const [x, y, z] of corners) {
      const world = matrix.transformPoint(new pc.Vec3(x, y, z), new pc.Vec3());
      const screen = this.projectWorld(world);
      if (!Number.isFinite(screen.x) || !Number.isFinite(screen.y)) continue;
      minX = Math.min(minX, screen.x);
      minY = Math.min(minY, screen.y);
      maxX = Math.max(maxX, screen.x);
      maxY = Math.max(maxY, screen.y);
    }
    if (!Number.isFinite(minX)) return null;
    return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
  }

  getCardScreenPoints() {
    return [...this.cardEntities.values()].map((entry) => {
      const rect = this.projectEntityRect(entry.entity);
      return {
        uid: entry.uid,
        name: cardName(entry.card),
        x: rect.x + rect.w / 2,
        y: rect.y + rect.h / 2,
        rect
      };
    }).filter((item) => item.rect);
  }

  getEnemyScreenPoints() {
    return [...this.enemyEntities.values()].map((entry) => {
      const rect = this.projectEntityRect(entry.entity);
      return {
        uid: entry.uid,
        label: entry.enemy.label,
        x: rect.x + rect.w / 2,
        y: rect.y + rect.h / 2,
        rect
      };
    }).filter((item) => item.rect);
  }

  getEnemyAnchor(uid) {
    const entry = this.enemyEntities.get(uid);
    if (!entry) return null;
    const rect = this.projectEntityRect(entry.entity);
    if (!rect) return null;
    return { x: rect.x + rect.w / 2, y: rect.y + rect.h };
  }

  getDebugInfo() {
    return {
      engine: 'playcanvas',
      version: pc.version,
      rootChildren: this.app.root.children.length,
      cardCount: this.cardEntities.size,
      enemyCount: this.enemyEntities.size,
      screen: this.currentScreen,
      cameraSettled: this.cameraTransition >= 1,
      canvas: { width: this.canvas.clientWidth, height: this.canvas.clientHeight }
    };
  }
}

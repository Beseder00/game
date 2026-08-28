import {
  Body,
  Box,
  ContactMaterial,
  Material,
  NaiveBroadphase,
  Vec3,
  World,
} from "cannon-es";
import {
  AmbientLight,
  Color,
  DirectionalLight,
  HemisphereLight,
  PerspectiveCamera,
  Scene,
  WebGLRenderer,
} from "three";
import { ControlPoint } from "./ControlPoint";
import { createObject } from "./createObject";
import { FollowCamera } from "./FollowCamera";
import { ObjectDeliveryUnit, oduMaterial } from "./ObjectDeliveryUnit";
import {
  resolvePhysicsTransform,
  typicalIncomingPhysics,
} from "./resolvePhysicsTransform";
import { buildTestChamber } from "./TestChamber";
import type { TransformerControls } from "./types";

const WORLD_GRAVITY_Y = -3.2;

/**
 * Control Point Transformer:
 * create object → set physics controls → pass through → form is derived
 * from those physics changes (not a fixed mesh swap).
 */
export class Game {
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(42, 1, 0.1, 200);
  private readonly renderer: WebGLRenderer;
  private readonly world = new World({
    gravity: new Vec3(0, WORLD_GRAVITY_Y, 0),
  });
  private readonly follow = new FollowCamera();
  private readonly units: ObjectDeliveryUnit[] = [];
  private transformer!: ControlPoint;
  private readonly hudStat: HTMLElement;
  private readonly hudForm: HTMLElement;
  private transformCount = 0;
  private lastTime = performance.now();
  private running = true;

  private readonly transformerConfig: TransformerControls = {
    gravityMultiplier: 1,
    velocityScale: 1,
    impulse: { x: 0.4, y: 0, z: 0 },
  };

  constructor(host: HTMLElement) {
    this.scene.background = new Color(0xb7c0cc);

    this.renderer = new WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    host.appendChild(this.renderer.domElement);

    const hud = document.createElement("div");
    hud.id = "hud";
    hud.innerHTML = `
      <div class="hud-main">
        <div class="hud-copy">
          <h1>Control Point Transformer</h1>
          <p>Create an object. Set physics. Pass through — form comes from the field.</p>
        </div>
        <button type="button" data-create>Create Object</button>
        <div class="config">
          <label>Velocity scale
            <input data-velocity type="range" min="0.5" max="1.6" step="0.05" value="1" />
            <span data-velocity-val>1.00</span>
          </label>
          <label>Gravity feel
            <input data-gravity type="range" min="0.5" max="1.6" step="0.05" value="1" />
            <span data-gravity-val>1.00</span>
          </label>
          <label>Impulse
            <input data-impulse type="range" min="0" max="2" step="0.1" value="0.4" />
            <span data-impulse-val>0.40</span>
          </label>
        </div>
      </div>
      <div class="hud-readout">
        <div class="stat" data-stat>Transforms: 0</div>
        <div class="form" data-form></div>
      </div>
    `;
    host.appendChild(hud);
    this.hudStat = hud.querySelector("[data-stat]")!;
    this.hudForm = hud.querySelector("[data-form]")!;
    this.bindControls(hud);
    this.refreshPrediction();

    this.setupLighting();
    this.setupLevel();
    this.setupTransformer();

    window.addEventListener("resize", this.onResize);
    this.onResize();
    requestAnimationFrame(this.tick);
  }

  private bindControls(hud: HTMLElement): void {
    hud.querySelector("[data-create]")?.addEventListener("click", () => {
      this.createAndSend();
    });

    const velocity = hud.querySelector<HTMLInputElement>("[data-velocity]")!;
    const gravity = hud.querySelector<HTMLInputElement>("[data-gravity]")!;
    const impulse = hud.querySelector<HTMLInputElement>("[data-impulse]")!;
    const velocityVal = hud.querySelector("[data-velocity-val]")!;
    const gravityVal = hud.querySelector("[data-gravity-val]")!;
    const impulseVal = hud.querySelector("[data-impulse-val]")!;

    const sync = () => {
      this.transformerConfig.velocityScale = Number(velocity.value);
      this.transformerConfig.gravityMultiplier = Number(gravity.value);
      this.transformerConfig.impulse.x = Number(impulse.value);
      velocityVal.textContent = this.transformerConfig.velocityScale.toFixed(2);
      gravityVal.textContent =
        this.transformerConfig.gravityMultiplier.toFixed(2);
      impulseVal.textContent = this.transformerConfig.impulse.x.toFixed(2);
      this.refreshPrediction();
    };

    velocity.addEventListener("input", sync);
    gravity.addEventListener("input", sync);
    impulse.addEventListener("input", sync);
  }

  private refreshPrediction(): void {
    const predicted = resolvePhysicsTransform(
      this.transformerConfig,
      typicalIncomingPhysics(),
    );
    this.hudForm.textContent = `Will become: ${predicted.formId} — ${predicted.label}`;
  }

  private createAndSend(): void {
    if (this.units.length > 0) return;
    const unit = createObject(this.scene, this.world, {
      position: new Vec3(-10.2, 2.6, 0),
      velocity: new Vec3(7.2, 0.15, 0),
    });
    this.units.push(unit);
  }

  private setupLighting(): void {
    this.scene.add(new HemisphereLight(0xe8eef8, 0x8a9099, 0.85));
    this.scene.add(new AmbientLight(0xffffff, 0.35));
    const sun = new DirectionalLight(0xffffff, 1.05);
    sun.position.set(6, 16, 10);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    this.scene.add(sun);
  }

  private setupLevel(): void {
    this.world.broadphase = new NaiveBroadphase();
    this.world.allowSleep = true;

    const groundMat = new Material("ground");
    this.world.addContactMaterial(
      new ContactMaterial(groundMat, oduMaterial, {
        friction: 0.5,
        restitution: 0.05,
      }),
    );

    buildTestChamber(this.scene);

    const groundBody = new Body({
      mass: 0,
      material: groundMat,
      collisionFilterGroup: 2,
      collisionFilterMask: 1,
    });
    groundBody.addShape(new Box(new Vec3(24, 0.5, 12)));
    groundBody.position.set(0, -0.5, 0);
    this.world.addBody(groundBody);
  }

  private setupTransformer(): void {
    this.transformer = new ControlPoint(
      this.scene,
      this.world,
      new Vec3(0, 2.6, 0),
      this.transformerConfig,
    );
  }

  private readonly onResize = (): void => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private readonly tick = (now: number): void => {
    if (!this.running) return;
    const dt = Math.min((now - this.lastTime) / 1000, 0.05);
    this.lastTime = now;

    for (const unit of this.units) {
      if (unit.alive) unit.applyGravityFeel(WORLD_GRAVITY_Y);
    }

    this.world.step(1 / 60, dt, 3);
    this.transformer.update(dt);

    for (let i = this.units.length - 1; i >= 0; i--) {
      const unit = this.units[i]!;
      if (!unit.alive) {
        this.units.splice(i, 1);
        continue;
      }

      if (unit.formId === "delivery" && unit.body.position.x < 0.6) {
        const targetY = 2.6;
        const y = unit.body.position.y;
        unit.body.velocity.y += (targetY - y) * 4 * dt;
        unit.body.velocity.y *= 0.98;
      }

      const replacement = this.transformer.tryTransform(
        this.scene,
        this.world,
        unit,
        (event) => {
          this.transformCount += 1;
          this.hudStat.textContent = `Transforms: ${this.transformCount}`;
          this.hudForm.textContent = `Became: ${event.toFormId} — ${event.label}`;
        },
      );
      if (replacement) {
        this.units[i] = replacement;
      }

      this.units[i]?.sync();

      const live = this.units[i];
      if (
        live &&
        (live.body.position.y < -2 ||
          live.body.position.x > 12 ||
          live.body.position.x < -14)
      ) {
        live.dispose(this.scene, this.world);
        this.units.splice(i, 1);
        this.refreshPrediction();
      }
    }

    this.follow.update(this.camera, dt);
    this.renderer.render(this.scene, this.camera);
    requestAnimationFrame(this.tick);
  };

  dispose(): void {
    this.running = false;
    window.removeEventListener("resize", this.onResize);
    this.renderer.dispose();
  }
}

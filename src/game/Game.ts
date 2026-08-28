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
  BASE_GRAVITY_Y,
  DEFAULT_LAUNCH_SPEED,
  gravityAccelY,
} from "./resolvePhysicsTransform";
import { buildTestChamber } from "./TestChamber";
import type { TransformerControls } from "./types";

/**
 * Control Point Transformer:
 * create a cube → set physics and epigenetic knobs → pass through.
 * Physics moves the same mass (F = m g, J = Δp). Expression changes the form.
 */
export class Game {
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(42, 1, 0.1, 200);
  private readonly renderer: WebGLRenderer;
  private readonly world = new World({
    gravity: new Vec3(0, BASE_GRAVITY_Y, 0),
  });
  private readonly follow = new FollowCamera();
  private readonly units: ObjectDeliveryUnit[] = [];
  private transformer!: ControlPoint;
  private readonly hudStat: HTMLElement;
  private transformCount = 0;
  private lastTime = performance.now();
  private running = true;

  private readonly transformerConfig: TransformerControls = {
    launchSpeed: DEFAULT_LAUNCH_SPEED,
    gravityMultiplier: 1,
    impulseMagnitude: 0.8,
    methylation: 0.35,
    plasticity: 0.55,
    potency: 0.6,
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
        <h1>Control Point Transformer</h1>
        <button type="button" data-create>Create Object</button>
        <div class="config">
          <div class="config-block">
            <h2>Physics</h2>
            <label>Velocity
              <input data-velocity type="range" min="4" max="12" step="0.2" value="7.2" />
              <span data-velocity-val>7.2</span>
            </label>
            <label>Gravity
              <input data-gravity type="range" min="0.4" max="1.8" step="0.05" value="1" />
              <span data-gravity-val>1.00</span>
            </label>
            <label>Impulse
              <input data-impulse type="range" min="0" max="6" step="0.2" value="0.8" />
              <span data-impulse-val>0.80</span>
            </label>
          </div>
          <div class="config-block">
            <h2>Expression</h2>
            <label>Methylation
              <input data-methylation type="range" min="0" max="1" step="0.05" value="0.35" />
              <span data-methylation-val>0.35</span>
            </label>
            <label>Plasticity
              <input data-plasticity type="range" min="0" max="1" step="0.05" value="0.55" />
              <span data-plasticity-val>0.55</span>
            </label>
            <label>Potency
              <input data-potency type="range" min="0" max="1" step="0.05" value="0.60" />
              <span data-potency-val>0.60</span>
            </label>
          </div>
        </div>
      </div>
      <div class="hud-readout">
        <div class="stat" data-stat>Transforms: 0</div>
      </div>
    `;
    host.appendChild(hud);
    this.hudStat = hud.querySelector("[data-stat]")!;
    this.bindControls(hud);

    this.setupLighting();
    this.setupLevel();
    this.setupTransformer();
    this.syncWorldGravity();

    window.addEventListener("resize", this.onResize);
    this.onResize();
    this.exposeDebug();
    requestAnimationFrame(this.tick);
  }

  /** Hidden probe for verification — not shown in the HUD. */
  private exposeDebug(): void {
    (
      window as Window & {
        __demo?: {
          config: () => TransformerControls;
          worldG: () => number;
          unit: () => {
            formId: string;
            mass: number;
            x: number;
            y: number;
            vx: number;
            vy: number;
            speed: number;
          } | null;
        };
      }
    ).__demo = {
      config: () => ({ ...this.transformerConfig }),
      worldG: () => this.world.gravity.y,
      unit: () => {
        const live = this.units.find((u) => u.alive);
        if (!live) return null;
        const v = live.body.velocity;
        return {
          formId: live.formId,
          mass: live.body.mass,
          x: live.body.position.x,
          y: live.body.position.y,
          vx: v.x,
          vy: v.y,
          speed: v.length(),
        };
      },
    };
  }

  private bindControls(hud: HTMLElement): void {
    hud.querySelector("[data-create]")?.addEventListener("click", () => {
      this.createAndSend();
    });

    const velocity = hud.querySelector<HTMLInputElement>("[data-velocity]")!;
    const gravity = hud.querySelector<HTMLInputElement>("[data-gravity]")!;
    const impulse = hud.querySelector<HTMLInputElement>("[data-impulse]")!;
    const methylation = hud.querySelector<HTMLInputElement>("[data-methylation]")!;
    const plasticity = hud.querySelector<HTMLInputElement>("[data-plasticity]")!;
    const potency = hud.querySelector<HTMLInputElement>("[data-potency]")!;

    const velocityVal = hud.querySelector("[data-velocity-val]")!;
    const gravityVal = hud.querySelector("[data-gravity-val]")!;
    const impulseVal = hud.querySelector("[data-impulse-val]")!;
    const methylationVal = hud.querySelector("[data-methylation-val]")!;
    const plasticityVal = hud.querySelector("[data-plasticity-val]")!;
    const potencyVal = hud.querySelector("[data-potency-val]")!;

    const sync = () => {
      this.transformerConfig.launchSpeed = Number(velocity.value);
      this.transformerConfig.gravityMultiplier = Number(gravity.value);
      this.transformerConfig.impulseMagnitude = Number(impulse.value);
      this.transformerConfig.methylation = Number(methylation.value);
      this.transformerConfig.plasticity = Number(plasticity.value);
      this.transformerConfig.potency = Number(potency.value);
      this.syncWorldGravity();

      velocityVal.textContent = this.transformerConfig.launchSpeed.toFixed(1);
      gravityVal.textContent =
        this.transformerConfig.gravityMultiplier.toFixed(2);
      impulseVal.textContent =
        this.transformerConfig.impulseMagnitude.toFixed(2);
      methylationVal.textContent =
        this.transformerConfig.methylation.toFixed(2);
      plasticityVal.textContent = this.transformerConfig.plasticity.toFixed(2);
      potencyVal.textContent = this.transformerConfig.potency.toFixed(2);
    };

    for (const input of [
      velocity,
      gravity,
      impulse,
      methylation,
      plasticity,
      potency,
    ]) {
      input.addEventListener("input", sync);
    }
  }

  /** cannon-es applies F = m * world.gravity each step. This is weight, not a costume. */
  private syncWorldGravity(): void {
    this.world.gravity.y = gravityAccelY(
      this.transformerConfig.gravityMultiplier,
    );
  }

  private createAndSend(): void {
    if (this.units.length > 0) return;
    const unit = createObject(this.scene, this.world, {
      position: new Vec3(-10.2, 2.6, 0),
      launchSpeed: this.transformerConfig.launchSpeed,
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

    this.syncWorldGravity();
    this.world.step(1 / 60, dt, 3);
    this.transformer.update(dt);

    for (let i = this.units.length - 1; i >= 0; i--) {
      const unit = this.units[i]!;
      if (!unit.alive) {
        this.units.splice(i, 1);
        continue;
      }

      const replacement = this.transformer.tryTransform(
        this.scene,
        this.world,
        unit,
        () => {
          this.transformCount += 1;
          this.hudStat.textContent = `Transforms: ${this.transformCount}`;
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

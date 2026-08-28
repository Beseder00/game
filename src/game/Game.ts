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
  Fog,
  GridHelper,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  WebGLRenderer,
} from "three";
import { ControlPoint } from "./ControlPoint";
import { FollowCamera } from "./FollowCamera";
import { ObjectDeliveryUnit, oduMaterial } from "./ObjectDeliveryUnit";
import { Spawner } from "./Spawner";

export class Game {
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(55, 1, 0.1, 200);
  private readonly renderer: WebGLRenderer;
  private readonly world = new World({ gravity: new Vec3(0, -9.82, 0) });
  private readonly follow = new FollowCamera();
  private readonly units: ObjectDeliveryUnit[] = [];
  private readonly controlPoints: ControlPoint[] = [];
  private readonly spawners: Spawner[] = [];
  private readonly hudStat: HTMLElement;
  private transformCount = 0;
  private lastTime = performance.now();
  private running = true;

  constructor(host: HTMLElement) {
    this.scene.background = new Color(0x0b1220);
    this.scene.fog = new Fog(0x0b1220, 28, 70);

    this.renderer = new WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    host.appendChild(this.renderer.domElement);

    const hud = document.createElement("div");
    hud.id = "hud";
    hud.innerHTML = `
      <h1>Transformer Control Point</h1>
      <p>Delivery cubes launch into yellow trigger volumes and transform into pink spheres — momentum preserved.</p>
      <div class="stat" data-stat>Transforms: 0</div>
    `;
    host.appendChild(hud);
    this.hudStat = hud.querySelector("[data-stat]")!;

    this.setupLighting();
    this.setupLevel();
    this.setupGameplay();

    window.addEventListener("resize", this.onResize);
    this.onResize();
    requestAnimationFrame(this.tick);
  }

  private setupLighting(): void {
    this.scene.add(new AmbientLight(0x7f8da3, 0.55));
    const sun = new DirectionalLight(0xffffff, 1.15);
    sun.position.set(8, 18, 10);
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
        friction: 0.25,
        restitution: 0.35,
      }),
    );

    const ground = new Mesh(
      new PlaneGeometry(80, 40),
      new MeshStandardMaterial({ color: 0x1b263b, roughness: 0.9 }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.scene.add(ground);

    const grid = new GridHelper(80, 40, 0x33415c, 0x1f2a44);
    grid.position.y = 0.01;
    this.scene.add(grid);

    const groundBody = new Body({
      mass: 0,
      material: groundMat,
      collisionFilterGroup: 2,
      collisionFilterMask: 1,
    });
    groundBody.addShape(new Box(new Vec3(40, 0.5, 20)));
    groundBody.position.set(0, -0.5, 0);
    this.world.addBody(groundBody);

    this.camera.position.set(0, 10, 18);
    this.camera.lookAt(0, 1, 0);
  }

  private setupGameplay(): void {
    this.controlPoints.push(
      new ControlPoint(
        this.scene,
        this.world,
        new Vec3(0, 2.2, 0),
        {
          gravityMultiplier: 1.15,
          velocityScale: 1.05,
          impulse: { x: 0, y: 3.5, z: 0 },
          recipe: {
            formId: "transformed",
            shape: "sphere",
            scale: 1.15,
            color: 0xf72585,
          },
        },
        "sphere",
      ),
    );

    this.controlPoints.push(
      new ControlPoint(
        this.scene,
        this.world,
        new Vec3(8, 2.2, -1),
        {
          gravityMultiplier: 0.9,
          velocityScale: 1.2,
          impulse: { x: 1.5, y: 2.2, z: 0 },
          recipe: {
            formId: "transformed",
            shape: "sphere",
            scale: 1.15,
            color: 0xf72585,
          },
        },
        "box",
      ),
    );

    this.spawners.push(
      new Spawner({
        position: new Vec3(-12, 3.2, 0),
        launchVelocity: new Vec3(10.5, 2.2, 0),
        intervalSeconds: 1.6,
        jitter: 0.9,
      }),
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

    this.world.step(1 / 60, dt, 3);

    for (const spawner of this.spawners) {
      spawner.update(dt, this.scene, this.world, (unit) => {
        this.units.push(unit);
        this.follow.setTarget(unit.mesh);
      });
    }

    for (let i = this.units.length - 1; i >= 0; i--) {
      const unit = this.units[i]!;
      if (!unit.alive) {
        this.units.splice(i, 1);
        continue;
      }

      for (const cp of this.controlPoints) {
        const replacement = cp.tryTransform(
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
          this.follow.setTarget(replacement.mesh);
          break;
        }
      }

      this.units[i]?.sync();

      const live = this.units[i];
      if (live && live.body.position.y < -8) {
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

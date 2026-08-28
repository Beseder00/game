import { Body, Box, Sphere, Vec3, type World } from "cannon-es";
import {
  BoxGeometry,
  Mesh,
  MeshStandardMaterial,
  SphereGeometry,
  type Scene,
} from "three";
import {
  ObjectDeliveryUnit,
  spawnTransformedUnit,
} from "./ObjectDeliveryUnit";
import type { ControlPointConfig } from "./types";

export type TransformEvent = {
  fromFormId: string;
  toFormId: string;
  position: { x: number; y: number; z: number };
};

/**
 * One Control Point type for MVP:
 * visible trigger volume → destroy original → spawn transformed form
 * with velocity transfer + optional physics tweaks.
 */
export class ControlPoint {
  readonly mesh: Mesh;
  readonly trigger: Body;
  readonly config: ControlPointConfig;
  private readonly cooldown = new WeakSet<object>();
  /** Approx enter radius used by the MVP distance check. */
  private readonly radius: number;

  constructor(
    scene: Scene,
    world: World,
    position: Vec3,
    config: ControlPointConfig,
    shape: "box" | "sphere" = "sphere",
  ) {
    this.config = config;

    const visual =
      shape === "box"
        ? new BoxGeometry(2.4, 2.4, 2.4)
        : new SphereGeometry(1.35, 28, 18);

    this.mesh = new Mesh(
      visual,
      new MeshStandardMaterial({
        color: 0xffd166,
        transparent: true,
        opacity: 0.28,
        roughness: 0.2,
        metalness: 0.1,
        emissive: 0xffd166,
        emissiveIntensity: 0.35,
        depthWrite: false,
      }),
    );
    this.mesh.position.set(position.x, position.y, position.z);
    scene.add(this.mesh);

    this.trigger = new Body({
      isTrigger: true,
      mass: 0,
      position: position.clone(),
      collisionResponse: false,
      collisionFilterGroup: 4,
      collisionFilterMask: 0,
    });
    if (shape === "box") {
      this.trigger.addShape(new Box(new Vec3(1.2, 1.2, 1.2)));
      this.radius = 1.5;
    } else {
      this.trigger.addShape(new Sphere(1.35));
      this.radius = 1.35;
    }
    world.addBody(this.trigger);
  }

  /**
   * If unit entered this volume and is eligible, transform it in place.
   * Returns the replacement unit when a transform occurs.
   */
  tryTransform(
    scene: Scene,
    world: World,
    unit: ObjectDeliveryUnit,
    onTransform?: (event: TransformEvent) => void,
  ): ObjectDeliveryUnit | null {
    if (!unit.alive) return null;
    if (unit.formId === this.config.recipe.formId) return null;
    if (this.cooldown.has(unit.body)) return null;
    if (!this.overlaps(unit)) return null;

    this.cooldown.add(unit.body);

    const fromFormId = unit.formId;
    const impulse = new Vec3(
      this.config.impulse.x,
      this.config.impulse.y,
      this.config.impulse.z,
    );

    // Apply gravity multiplier to the world briefly per-body via force scale:
    // MVP exposes the knob on the control point; we bake it into vertical velocity.
    const velocityScale = this.config.velocityScale;
    const gravityBoost = new Vec3(
      0,
      (this.config.gravityMultiplier - 1) * -2.5,
      0,
    );
    impulse.vadd(gravityBoost, impulse);

    const replacement = spawnTransformedUnit(
      scene,
      world,
      unit,
      this.config.recipe,
      velocityScale,
      impulse,
    );

    onTransform?.({
      fromFormId,
      toFormId: replacement.formId,
      position: {
        x: unit.body.position.x,
        y: unit.body.position.y,
        z: unit.body.position.z,
      },
    });

    // Prevent immediate re-trigger on the new body while still overlapping.
    this.cooldown.add(replacement.body);
    unit.dispose(scene, world);
    this.burst(scene, replacement.body.position);

    return replacement;
  }

  private overlaps(unit: ObjectDeliveryUnit): boolean {
    const a = this.trigger.position;
    const b = unit.body.position;
    const dx = a.x - b.x;
    const dy = a.y - b.y;
    const dz = a.z - b.z;
    const distSq = dx * dx + dy * dy + dz * dz;
    // Include unit half-extent so grazing passes still count as enter.
    const enter = this.radius + 0.55;
    return distSq <= enter * enter;
  }

  /** Tiny particle burst stand-in (scaled cubes that fade). */
  private burst(scene: Scene, at: Vec3): void {
    const pieces: Mesh[] = [];
    for (let i = 0; i < 10; i++) {
      const m = new Mesh(
        new BoxGeometry(0.12, 0.12, 0.12),
        new MeshStandardMaterial({
          color: 0xfff3b0,
          emissive: 0xffd166,
          emissiveIntensity: 0.8,
        }),
      );
      m.position.set(
        at.x + (Math.random() - 0.5) * 0.6,
        at.y + (Math.random() - 0.5) * 0.6,
        at.z + (Math.random() - 0.5) * 0.6,
      );
      scene.add(m);
      pieces.push(m);
    }

    const start = performance.now();
    const tick = () => {
      const t = (performance.now() - start) / 450;
      if (t >= 1) {
        for (const m of pieces) {
          scene.remove(m);
          m.geometry.dispose();
          (m.material as MeshStandardMaterial).dispose();
        }
        return;
      }
      for (const m of pieces) {
        m.position.y += 0.02;
        m.scale.multiplyScalar(0.96);
        (m.material as MeshStandardMaterial).opacity = 1 - t;
        (m.material as MeshStandardMaterial).transparent = true;
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
}

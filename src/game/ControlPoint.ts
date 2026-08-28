import { Body, Sphere, Vec3, type World } from "cannon-es";
import {
  Color,
  DoubleSide,
  Group,
  Mesh,
  MeshStandardMaterial,
  RingGeometry,
  SphereGeometry,
  TorusGeometry,
  type Scene,
} from "three";
import {
  ObjectDeliveryUnit,
  spawnTransformedUnit,
} from "./ObjectDeliveryUnit";
import { resolvePhysicsTransform } from "./resolvePhysicsTransform";
import type { TransformerControls } from "./types";

export type TransformEvent = {
  fromFormId: string;
  toFormId: string;
  label: string;
  position: { x: number; y: number; z: number };
};

/**
 * Stargate-style Control Point:
 * stone ring + purple vortex trigger → destroy original → spawn new form.
 */
export class ControlPoint {
  readonly root: Group;
  readonly trigger: Body;
  readonly config: TransformerControls;
  private readonly cooldown = new WeakSet<object>();
  private readonly radius: number;
  private readonly vortex: Mesh;
  private spin = 0;

  constructor(
    scene: Scene,
    world: World,
    position: Vec3,
    config: TransformerControls,
  ) {
    this.config = config;
    this.radius = 1.55;
    this.root = new Group();
    this.root.position.set(position.x, position.y, position.z);

    // Outer carved ring
    const ring = new Mesh(
      new TorusGeometry(2.15, 0.28, 16, 64),
      new MeshStandardMaterial({
        color: 0x6d675f,
        roughness: 0.55,
        metalness: 0.35,
      }),
    );
    ring.rotation.y = Math.PI / 2;
    ring.castShadow = true;
    this.root.add(ring);

    // Inner glyph band
    const inner = new Mesh(
      new TorusGeometry(1.85, 0.08, 10, 48),
      new MeshStandardMaterial({
        color: 0x3a3530,
        emissive: 0x8b1e1e,
        emissiveIntensity: 0.45,
        roughness: 0.4,
        metalness: 0.5,
      }),
    );
    inner.rotation.y = Math.PI / 2;
    this.root.add(inner);

    // Pedestal
    const pedestal = new Mesh(
      new SphereGeometry(0.95, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2),
      new MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.7, metalness: 0.2 }),
    );
    pedestal.position.y = -2.05;
    pedestal.scale.set(1.35, 1.1, 1.35);
    pedestal.castShadow = true;
    pedestal.receiveShadow = true;
    this.root.add(pedestal);

    // Purple energy vortex (visible trigger volume)
    this.vortex = new Mesh(
      new RingGeometry(0.2, 1.7, 48),
      new MeshStandardMaterial({
        color: new Color(0x7b2cbf),
        emissive: new Color(0x9b5cff),
        emissiveIntensity: 0.85,
        transparent: true,
        opacity: 0.55,
        side: DoubleSide,
        depthWrite: false,
        roughness: 0.2,
        metalness: 0.1,
      }),
    );
    this.vortex.rotation.y = Math.PI / 2;
    this.root.add(this.vortex);

    const core = new Mesh(
      new SphereGeometry(0.35, 16, 12),
      new MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0xcbb6ff,
        emissiveIntensity: 1.2,
        transparent: true,
        opacity: 0.65,
      }),
    );
    this.root.add(core);

    scene.add(this.root);

    this.trigger = new Body({
      isTrigger: true,
      mass: 0,
      position: position.clone(),
      collisionResponse: false,
      collisionFilterGroup: 4,
      collisionFilterMask: 0,
    });
    this.trigger.addShape(new Sphere(this.radius));
    world.addBody(this.trigger);
  }

  update(dt: number): void {
    this.spin += dt * 1.4;
    this.vortex.rotation.z = this.spin;
  }

  tryTransform(
    scene: Scene,
    world: World,
    unit: ObjectDeliveryUnit,
    onTransform?: (event: TransformEvent) => void,
  ): ObjectDeliveryUnit | null {
    if (!unit.alive) return null;
    if (unit.formId !== "delivery") return null;
    if (this.cooldown.has(unit.body)) return null;
    if (!this.overlaps(unit)) return null;

    this.cooldown.add(unit.body);

    const incomingSpeed = unit.body.velocity.length();
    const recipe = resolvePhysicsTransform(this.config, {
      mass: unit.body.mass,
      speed: incomingSpeed,
      velocity: {
        x: unit.body.velocity.x,
        y: unit.body.velocity.y,
        z: unit.body.velocity.z,
      },
    });

    const outgoing = unit.body.velocity.clone().scale(this.config.velocityScale);
    outgoing.vadd(
      new Vec3(
        this.config.impulse.x,
        this.config.impulse.y,
        this.config.impulse.z,
      ),
      outgoing,
    );

    const replacement = spawnTransformedUnit(
      scene,
      world,
      unit,
      recipe,
      outgoing,
    );

    onTransform?.({
      fromFormId: unit.formId,
      toFormId: replacement.formId,
      label: recipe.label,
      position: {
        x: unit.body.position.x,
        y: unit.body.position.y,
        z: unit.body.position.z,
      },
    });

    this.cooldown.add(replacement.body);
    unit.dispose(scene, world);
    this.flash();
    return replacement;
  }

  private overlaps(unit: ObjectDeliveryUnit): boolean {
    const a = this.trigger.position;
    const b = unit.body.position;
    const dx = a.x - b.x;
    const dy = a.y - b.y;
    const dz = a.z - b.z;
    const enter = this.radius + 0.35;
    return dx * dx + dy * dy + dz * dz <= enter * enter;
  }

  private flash(): void {
    const mat = this.vortex.material as MeshStandardMaterial;
    const base = mat.emissiveIntensity;
    mat.emissiveIntensity = 2.2;
    window.setTimeout(() => {
      mat.emissiveIntensity = base;
    }, 120);
  }
}

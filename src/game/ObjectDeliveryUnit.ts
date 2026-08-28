import {
  Body,
  Box,
  Cylinder,
  Material,
  Sphere,
  Vec3,
  type World,
} from "cannon-es";
import {
  BoxGeometry,
  CylinderGeometry,
  Mesh,
  MeshStandardMaterial,
  SphereGeometry,
  type Scene,
} from "three";
import type { PhysicsActor, TransformRecipe } from "./types";

/** Shared cannon material so Game can register contact friction/restitution. */
export const oduMaterial = new Material("odu");

const FORM_PRESETS: Record<string, TransformRecipe> = {
  delivery: {
    formId: "delivery",
    shape: "box",
    scale: 1,
    color: 0x4cc9f0,
  },
  transformed: {
    formId: "transformed",
    shape: "sphere",
    scale: 1.15,
    color: 0xf72585,
  },
};

export function getFormPreset(formId: string): TransformRecipe {
  return FORM_PRESETS[formId] ?? FORM_PRESETS.delivery;
}

function createGeometry(recipe: TransformRecipe) {
  const s = recipe.scale;
  switch (recipe.shape) {
    case "sphere":
      return new SphereGeometry(0.45 * s, 24, 16);
    case "cylinder":
      return new CylinderGeometry(0.35 * s, 0.35 * s, 0.9 * s, 20);
    case "box":
    default:
      return new BoxGeometry(0.8 * s, 0.8 * s, 0.8 * s);
  }
}

function createShape(recipe: TransformRecipe) {
  const s = recipe.scale;
  switch (recipe.shape) {
    case "sphere":
      return new Sphere(0.45 * s);
    case "cylinder":
      return new Cylinder(0.35 * s, 0.35 * s, 0.9 * s, 12);
    case "box":
    default:
      return new Box(new Vec3(0.4 * s, 0.4 * s, 0.4 * s));
  }
}

export class ObjectDeliveryUnit implements PhysicsActor {
  readonly mesh: Mesh;
  readonly body: Body;
  formId: string;
  alive = true;

  constructor(
    scene: Scene,
    world: World,
    position: Vec3,
    velocity: Vec3,
    formId = "delivery",
  ) {
    const recipe = getFormPreset(formId);
    this.formId = recipe.formId;

    this.mesh = new Mesh(
      createGeometry(recipe),
      new MeshStandardMaterial({
        color: recipe.color,
        roughness: 0.35,
        metalness: 0.2,
        emissive: recipe.color,
        emissiveIntensity: 0.15,
      }),
    );
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.mesh.position.set(position.x, position.y, position.z);
    scene.add(this.mesh);

    this.body = new Body({
      mass: 1,
      position: position.clone(),
      material: oduMaterial,
      linearDamping: 0.01,
      angularDamping: 0.05,
      // Units collide with ground only — not each other — so the MVP lane stays clear.
      collisionFilterGroup: 1,
      collisionFilterMask: 2,
    });
    this.body.addShape(createShape(recipe));
    this.body.velocity.copy(velocity);
    world.addBody(this.body);
  }

  sync(): void {
    this.mesh.position.set(
      this.body.position.x,
      this.body.position.y,
      this.body.position.z,
    );
    this.mesh.quaternion.set(
      this.body.quaternion.x,
      this.body.quaternion.y,
      this.body.quaternion.z,
      this.body.quaternion.w,
    );
  }

  dispose(scene: Scene, world: World): void {
    this.alive = false;
    scene.remove(this.mesh);
    this.mesh.geometry.dispose();
    (this.mesh.material as MeshStandardMaterial).dispose();
    world.removeBody(this.body);
  }
}

/** Spawn a replacement unit that inherits position + velocity from a source. */
export function spawnTransformedUnit(
  scene: Scene,
  world: World,
  source: ObjectDeliveryUnit,
  recipe: TransformRecipe,
  velocityScale: number,
  impulse: Vec3,
): ObjectDeliveryUnit {
  const pos = source.body.position.clone();
  const vel = source.body.velocity.clone().scale(velocityScale);
  vel.vadd(impulse, vel);

  const unit = new ObjectDeliveryUnit(scene, world, pos, vel, recipe.formId);
  // Override visual/physics with the recipe (preset may already match).
  unit.formId = recipe.formId;
  return unit;
}

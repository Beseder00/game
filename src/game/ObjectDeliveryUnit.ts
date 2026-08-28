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
  IcosahedronGeometry,
  Mesh,
  MeshStandardMaterial,
  SphereGeometry,
  type Scene,
} from "three";
import type { PhysicsActor, TransformRecipe } from "./types";

export const oduMaterial = new Material("odu");

const FORM_PRESETS: Record<string, TransformRecipe> = {
  delivery: {
    formId: "delivery",
    shape: "box",
    scale: 1,
    color: 0xd7dde8,
  },
  transformed: {
    formId: "transformed",
    shape: "icosahedron",
    scale: 1.05,
    color: 0x2b303b,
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
    case "icosahedron":
      return new IcosahedronGeometry(0.55 * s, 0);
    case "box":
    default:
      return new BoxGeometry(0.85 * s, 0.85 * s, 0.85 * s);
  }
}

function createShape(recipe: TransformRecipe) {
  const s = recipe.scale;
  switch (recipe.shape) {
    case "sphere":
    case "icosahedron":
      return new Sphere(0.5 * s);
    case "cylinder":
      return new Cylinder(0.35 * s, 0.35 * s, 0.9 * s, 12);
    case "box":
    default:
      return new Box(new Vec3(0.42 * s, 0.42 * s, 0.42 * s));
  }
}

function createMaterial(recipe: TransformRecipe): MeshStandardMaterial {
  if (recipe.formId === "transformed") {
    return new MeshStandardMaterial({
      color: recipe.color,
      roughness: 0.35,
      metalness: 0.55,
      emissive: 0x6b2dff,
      emissiveIntensity: 0.22,
      flatShading: true,
    });
  }
  return new MeshStandardMaterial({
    color: recipe.color,
    roughness: 0.45,
    metalness: 0.15,
  });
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

    this.mesh = new Mesh(createGeometry(recipe), createMaterial(recipe));
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.mesh.position.set(position.x, position.y, position.z);
    scene.add(this.mesh);

    this.body = new Body({
      mass: 1,
      position: position.clone(),
      material: oduMaterial,
      linearDamping: 0.01,
      angularDamping: 0.08,
      collisionFilterGroup: 1,
      collisionFilterMask: 2,
    });
    this.body.addShape(createShape(recipe));
    this.body.velocity.copy(velocity);
    // Keep delivery cubes upright and readable on the beam path.
    this.body.fixedRotation = recipe.formId === "delivery";
    this.body.updateMassProperties();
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
  unit.formId = recipe.formId;
  return unit;
}

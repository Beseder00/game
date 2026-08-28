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
  OctahedronGeometry,
  SphereGeometry,
  type Scene,
} from "three";
import type { PhysicsActor, TransformRecipe } from "./types";

export const oduMaterial = new Material("odu");

export const DELIVERY_RECIPE: TransformRecipe = {
  formId: "delivery",
  label: "Created object",
  shape: "box",
  scale: 1,
  color: 0xd7dde8,
  mass: 1,
  stretch: { x: 1, y: 1, z: 1 },
  angularSpeed: 0,
  gravityScale: 1,
  linearDamping: 0.01,
};

function createGeometry(recipe: TransformRecipe) {
  const s = recipe.scale;
  switch (recipe.shape) {
    case "sphere":
      return new SphereGeometry(0.48 * s, 28, 18);
    case "cylinder":
      return new CylinderGeometry(0.28 * s, 0.28 * s, 1.1 * s, 20);
    case "disc":
      return new CylinderGeometry(0.62 * s, 0.62 * s, 0.18 * s, 28);
    case "icosahedron":
      return new IcosahedronGeometry(0.55 * s, 1);
    case "octahedron":
      return new OctahedronGeometry(0.55 * s, 0);
    case "box":
    default:
      return new BoxGeometry(0.85 * s, 0.85 * s, 0.85 * s);
  }
}

function createShape(recipe: TransformRecipe) {
  const s = recipe.scale;
  const st = recipe.stretch;
  switch (recipe.shape) {
    case "sphere":
    case "icosahedron":
    case "octahedron":
      return new Sphere(0.5 * s * Math.max(st.x, st.y, st.z));
    case "disc":
      return new Cylinder(0.62 * s * st.x, 0.62 * s * st.z, 0.18 * s * st.y, 12);
    case "cylinder":
      return new Cylinder(0.28 * s * st.y, 0.28 * s * st.z, 1.1 * s * st.x, 12);
    case "box":
    default:
      return new Box(
        new Vec3(0.42 * s * st.x, 0.42 * s * st.y, 0.42 * s * st.z),
      );
  }
}

function createMaterial(recipe: TransformRecipe): MeshStandardMaterial {
  const transformed = recipe.formId !== "delivery";
  return new MeshStandardMaterial({
    color: recipe.color,
    roughness: transformed ? 0.32 : 0.45,
    metalness: transformed ? 0.5 : 0.15,
    emissive: transformed ? recipe.color : 0x000000,
    emissiveIntensity: transformed ? 0.18 : 0,
    flatShading:
      recipe.shape === "icosahedron" ||
      recipe.shape === "octahedron" ||
      recipe.shape === "box",
  });
}

export class ObjectDeliveryUnit implements PhysicsActor {
  readonly mesh: Mesh;
  readonly body: Body;
  readonly recipe: TransformRecipe;
  formId: string;
  gravityScale: number;
  alive = true;

  constructor(
    scene: Scene,
    world: World,
    position: Vec3,
    velocity: Vec3,
    recipe: TransformRecipe = DELIVERY_RECIPE,
  ) {
    this.recipe = recipe;
    this.formId = recipe.formId;
    this.gravityScale = recipe.gravityScale;

    this.mesh = new Mesh(createGeometry(recipe), createMaterial(recipe));
    this.mesh.scale.set(recipe.stretch.x, recipe.stretch.y, recipe.stretch.z);
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.mesh.position.set(position.x, position.y, position.z);
    if (recipe.shape === "cylinder") {
      this.mesh.rotation.z = Math.PI / 2;
    }
    scene.add(this.mesh);

    this.body = new Body({
      mass: recipe.mass,
      position: position.clone(),
      material: oduMaterial,
      linearDamping: recipe.linearDamping,
      angularDamping: 0.08,
      collisionFilterGroup: 1,
      collisionFilterMask: 2,
    });
    this.body.addShape(createShape(recipe));
    this.body.velocity.copy(velocity);
    this.body.fixedRotation = recipe.formId === "delivery";
    this.body.updateMassProperties();
    if (recipe.angularSpeed > 0) {
      this.body.angularVelocity.set(0.2, recipe.angularSpeed, 0.15);
    }
    world.addBody(this.body);
  }

  applyGravityFeel(worldGravityY: number): void {
    const extra = this.gravityScale - 1;
    if (Math.abs(extra) < 0.001) return;
    this.body.force.y += extra * this.body.mass * worldGravityY;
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
  outgoingVelocity: Vec3,
): ObjectDeliveryUnit {
  return new ObjectDeliveryUnit(
    scene,
    world,
    source.body.position.clone(),
    outgoingVelocity,
    recipe,
  );
}

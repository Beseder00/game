import type { Body } from "cannon-es";
import type { Object3D } from "three";

/** Visual + physics pair for anything that moves in the level. */
export type PhysicsActor = {
  mesh: Object3D;
  body: Body;
};

export type TransformRecipe = {
  /** Logical form id after passing a control point. */
  formId: string;
  /** Visual scale applied to the replacement mesh. */
  scale: number;
  /** Mesh color (hex). */
  color: number;
  /** Shape used for the replacement body. */
  shape: "box" | "sphere" | "cylinder";
};

export type ControlPointConfig = {
  gravityMultiplier: number;
  velocityScale: number;
  /** Optional impulse applied in world space on transform. */
  impulse: { x: number; y: number; z: number };
  recipe: TransformRecipe;
};

export type SpawnRequest = {
  position: { x: number; y: number; z: number };
  velocity: { x: number; y: number; z: number };
  formId?: string;
};

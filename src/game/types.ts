export type FormShape = "box" | "sphere" | "cylinder" | "icosahedron";

/** Visual + physics pair for anything that moves in the level. */
export type PhysicsActor = {
  mesh: import("three").Object3D;
  body: import("cannon-es").Body;
};

export type TransformRecipe = {
  formId: string;
  scale: number;
  color: number;
  shape: FormShape;
};

export type ControlPointConfig = {
  gravityMultiplier: number;
  velocityScale: number;
  impulse: { x: number; y: number; z: number };
  recipe: TransformRecipe;
};

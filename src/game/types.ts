export type FormShape =
  | "box"
  | "sphere"
  | "cylinder"
  | "icosahedron"
  | "octahedron"
  | "disc";

export type PhysicsActor = {
  mesh: import("three").Object3D;
  body: import("cannon-es").Body;
};

/** High-level knobs on the transformer. Form is derived from these + incoming motion. */
export type TransformerControls = {
  gravityMultiplier: number;
  velocityScale: number;
  impulse: { x: number; y: number; z: number };
};

export type TransformRecipe = {
  formId: string;
  label: string;
  shape: FormShape;
  scale: number;
  color: number;
  mass: number;
  stretch: { x: number; y: number; z: number };
  angularSpeed: number;
  gravityScale: number;
  linearDamping: number;
};

export type IncomingPhysics = {
  mass: number;
  speed: number;
  velocity: { x: number; y: number; z: number };
};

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

/**
 * Layer 1 — Newtonian knobs. These change forces, launch speed, and momentum.
 * They do not pick a mesh.
 */
export type PhysicsControls = {
  /** Initial launch speed (m/s) when the cube is created. Not a velocity multiplier. */
  launchSpeed: number;
  /** Scales world g. Weight is m|g|; cannon-es integrates F = m g each step. */
  gravityMultiplier: number;
  /** Impulse magnitude |J| in kg·m/s, applied along travel at the Control Point. */
  impulseMagnitude: number;
};

/**
 * Layer 2 — epigenetic knobs. These change gene expression (visible form).
 * They are not physics.
 */
export type EpigeneticControls = {
  /** 0 = open expression, 1 = silenced / locked. */
  methylation: number;
  /** 0 = environment cannot rewrite, 1 = highly plastic. */
  plasticity: number;
  /** 0 = stay close to the created cube, 1 = far phenotypic drift. */
  potency: number;
};

export type TransformerControls = PhysicsControls & EpigeneticControls;

export type IncomingPhysics = {
  mass: number;
  speed: number;
  velocity: { x: number; y: number; z: number };
};

/** Real physical quantities sampled at the gate — inputs to expression, not costumes. */
export type PhysicalSample = IncomingPhysics & {
  kineticEnergy: number;
  impulseMagnitude: number;
  weight: number;
  gravityAccel: number;
};

/** Effective expression state after knobs + physical modulation. */
export type ExpressionState = {
  methylation: number;
  plasticity: number;
  potency: number;
  /** Derived: how hard the environment is pushing expression. */
  stress: number;
  /** Derived: high gravitational load → compact; low load → expanded. */
  compaction: number;
  /** How freely physics may rewrite the base knobs. */
  openness: number;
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
  linearDamping: number;
};

import type {
  IncomingPhysics,
  TransformRecipe,
  TransformerControls,
} from "./types";

function length3(v: { x: number; y: number; z: number }): number {
  return Math.hypot(v.x, v.y, v.z);
}

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

function mixColor(a: number, b: number, t: number): number {
  const u = clamp(t, 0, 1);
  const ar = (a >> 16) & 255;
  const ag = (a >> 8) & 255;
  const ab = a & 255;
  const br = (b >> 16) & 255;
  const bg = (b >> 8) & 255;
  const bb = b & 255;
  const r = Math.round(ar + (br - ar) * u);
  const g = Math.round(ag + (bg - ag) * u);
  const bl = Math.round(ab + (bb - ab) * u);
  return (r << 16) | (g << 8) | bl;
}

/**
 * High-level physics read of the transformer, then a form that *is* that read.
 *
 * Users only see gravity / velocity / impulse. This maps those onto
 * weight, energy, shock, and buoyancy — then picks a visibly different object.
 */
export function resolvePhysicsTransform(
  controls: TransformerControls,
  incoming: IncomingPhysics,
): TransformRecipe {
  const g = controls.gravityMultiplier;
  const scale = controls.velocityScale;
  const shock = length3(controls.impulse);

  const vOut = incoming.speed * scale;
  const energy = 0.5 * incoming.mass * vOut * vOut;
  const weight = incoming.mass * g;
  const buoyancy = 1 / Math.max(g, 0.15);
  const liveliness = scale * (1 + shock);

  // Dominant physical story — one winner, readable in the output.
  if (shock >= 1.25) {
    return shattered(energy, shock, g);
  }
  if (g >= 1.25 && energy < 18) {
    return dense(weight, g);
  }
  if (g >= 1.2 && energy >= 18) {
    return flattened(weight, energy);
  }
  if (g <= 0.8 && shock < 0.7 && scale <= 1.05) {
    return buoyant(buoyancy, g);
  }
  if (scale >= 1.2 && shock < 1.1) {
    return streamlined(liveliness, scale);
  }
  return balanced(energy, g, scale);
}

export function typicalIncomingPhysics(): IncomingPhysics {
  return {
    mass: 1,
    speed: 7.2,
    velocity: { x: 7.2, y: 0.15, z: 0 },
  };
}

function dense(weight: number, g: number): TransformRecipe {
  const compact = clamp(0.55 + weight * 0.12, 0.6, 0.95);
  return {
    formId: "dense",
    label: "Dense — high gravity, low energy. Mass packs inward.",
    shape: "box",
    scale: compact,
    color: mixColor(0x2b303b, 0x1a120c, clamp((g - 1) * 1.4, 0, 1)),
    mass: clamp(1.4 + weight * 0.5, 1.6, 3.2),
    stretch: { x: 0.85, y: 0.7, z: 0.85 },
    angularSpeed: 0.4,
    gravityScale: g,
    linearDamping: 0.08,
  };
}

function flattened(weight: number, energy: number): TransformRecipe {
  const squash = clamp(1.15 + energy * 0.01, 1.15, 1.55);
  return {
    formId: "flattened",
    label: "Flattened — heavy field plus leftover speed. Gravity pancakes it.",
    shape: "disc",
    scale: squash,
    color: mixColor(0x4a4338, 0x8a5a2b, clamp(weight - 1, 0, 1)),
    mass: clamp(1.3 + weight * 0.25, 1.3, 2.4),
    stretch: { x: 1.35, y: 0.28, z: 1.35 },
    angularSpeed: 2.2,
    gravityScale: weight,
    linearDamping: 0.04,
  };
}

function buoyant(buoyancy: number, g: number): TransformRecipe {
  const swell = clamp(0.95 + buoyancy * 0.35, 1.1, 1.7);
  return {
    formId: "buoyant",
    label: "Buoyant — weak gravity. Volume expands, mass drops.",
    shape: "sphere",
    scale: swell,
    color: mixColor(0x9ec9ff, 0xe8f4ff, clamp(1 - g, 0, 1)),
    mass: clamp(0.28 + g * 0.25, 0.25, 0.7),
    stretch: { x: 1, y: 1.15, z: 1 },
    angularSpeed: 0.8,
    gravityScale: g,
    linearDamping: 0.02,
  };
}

function streamlined(liveliness: number, scale: number): TransformRecipe {
  const length = clamp(0.9 + (scale - 1) * 1.4, 1, 1.8);
  return {
    formId: "streamlined",
    label: "Streamlined — velocity scaled up. Flow stretches the body.",
    shape: "cylinder",
    scale: 1,
    color: mixColor(0x3d5a80, 0x00b4d8, clamp((liveliness - 1) * 0.8, 0, 1)),
    mass: 0.85,
    stretch: { x: length * 1.6, y: 0.55, z: 0.55 },
    angularSpeed: 0.2,
    gravityScale: 1,
    linearDamping: 0.01,
  };
}

function shattered(energy: number, shock: number, g: number): TransformRecipe {
  const spike = clamp(0.95 + shock * 0.25 + energy * 0.008, 1.05, 1.7);
  return {
    formId: "shattered",
    label: "Shattered — hard impulse. Shock fractures the form.",
    shape: "icosahedron",
    scale: spike,
    color: mixColor(0x6b2dff, 0xff4d6d, clamp(shock / 2, 0, 1)),
    mass: 0.7,
    stretch: { x: 1, y: 1, z: 1 },
    angularSpeed: 6 + shock * 4,
    gravityScale: g,
    linearDamping: 0.015,
  };
}

function balanced(energy: number, g: number, scale: number): TransformRecipe {
  return {
    formId: "balanced",
    label: "Balanced — near-neutral field. Faceted hold of the input.",
    shape: "octahedron",
    scale: clamp(0.95 + energy * 0.008, 0.95, 1.25),
    color: mixColor(0x2b303b, 0x7b2cbf, clamp(Math.abs(scale - 1) + Math.abs(g - 1), 0, 1)),
    mass: 1,
    stretch: { x: 1, y: 1, z: 1 },
    angularSpeed: 1.2,
    gravityScale: g,
    linearDamping: 0.03,
  };
}

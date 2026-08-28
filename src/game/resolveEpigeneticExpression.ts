import type {
  EpigeneticControls,
  ExpressionState,
  PhysicalSample,
  TransformRecipe,
} from "./types";

/**
 * Layer 2 — epigenetic expression.
 *
 * This is gene-expression change, not physics. The visible mesh is a phenotype.
 * Real physical quantities (KE, |J|, weight) may modulate the expression state,
 * but they do not "become" an egg or a golf ball by themselves.
 */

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

/** Reference scales so modulation terms are dimensionless and readable. */
export const KE_REF = 0.5 * 1 * 7.2 * 7.2;
export const J_REF = 4;
export const WEIGHT_REF = 1 * 3.2;

export function resolveExpressionState(
  knobs: EpigeneticControls,
  sample: PhysicalSample,
): ExpressionState {
  const keNorm = sample.kineticEnergy / KE_REF;
  const jNorm = sample.impulseMagnitude / J_REF;
  const wNorm = sample.weight / WEIGHT_REF;

  // Locked chromatin (high methylation) blocks environmental rewrite.
  const openness = (1 - knobs.methylation) * (0.25 + 0.75 * knobs.plasticity);

  // Stress is mostly impact (|J|). KE can open methylation, but is not a costume kick.
  const stress = clamp(
    knobs.plasticity * 0.3 + openness * (0.7 * jNorm + 0.15 * keNorm),
    0,
    1,
  );

  // Speed / KE can pry methylation open when the locus is plastic.
  const methylation = clamp(knobs.methylation - openness * 0.4 * keNorm, 0, 1);

  // Impact energy can push potency — the form may drift farther from the cube.
  const potency = clamp(knobs.potency + openness * 0.35 * jNorm, 0, 1);

  // Gravitational load biases compact vs expanded expression. Default weight → 0.5.
  const compaction = clamp(0.5 + 0.5 * (wNorm - 1), 0, 1);

  return {
    methylation,
    plasticity: knobs.plasticity,
    potency,
    stress,
    compaction,
    openness,
  };
}

export type ExpressedFormId =
  | "lineage"
  | "fractured"
  | "spread"
  | "compact"
  | "expanded"
  | "elongated"
  | "facultative";

/**
 * Map expression state → phenotype. This table is expression, not mechanics.
 */
export function pickExpressedForm(
  state: ExpressionState,
  sample: PhysicalSample,
): ExpressedFormId {
  const keNorm = sample.kineticEnergy / KE_REF;
  const jNorm = sample.impulseMagnitude / J_REF;

  if (state.methylation >= 0.72 || state.potency <= 0.22) {
    return "lineage";
  }
  // Fractured is an impact phenotype — driven by |J|, not by launch speed alone.
  if (jNorm >= 0.85 && state.potency >= 0.4) {
    return "fractured";
  }
  if (state.compaction >= 0.72 && keNorm >= 1.15 && state.potency >= 0.35) {
    return "spread";
  }
  if (state.compaction >= 0.68 && state.potency >= 0.3) {
    return "compact";
  }
  if (state.compaction <= 0.32 && state.potency >= 0.3) {
    return "expanded";
  }
  // Elongated is a kinetic-expression bias. High |J| already took the fractured branch.
  if (keNorm >= 1.2 && jNorm < 0.7 && state.potency >= 0.35) {
    return "elongated";
  }
  return "facultative";
}

function phenotype(formId: ExpressedFormId, state: ExpressionState): TransformRecipe {
  const drift = state.potency;
  switch (formId) {
    case "lineage":
      return {
        formId,
        label: "Lineage — silenced or low potency; expression stays with the cube.",
        shape: "box",
        scale: 1,
        color: mixColor(0xd7dde8, 0x9aa3b2, state.methylation),
        mass: 1,
        stretch: { x: 1, y: 1, z: 1 },
        angularSpeed: 0,
        linearDamping: 0.04,
      };
    case "compact":
      return {
        formId,
        label: "Compact — load-biased expression packs the form inward.",
        shape: "box",
        scale: clamp(0.62 + (1 - state.compaction) * 0.2, 0.6, 0.9),
        color: mixColor(0x2b303b, 0x1a120c, state.compaction),
        mass: 1,
        stretch: { x: 0.85, y: 0.72, z: 0.85 },
        angularSpeed: 0.35,
        linearDamping: 0.06,
      };
    case "expanded":
      return {
        formId,
        label: "Expanded — low load opens volume. Expression, not buoyancy physics.",
        shape: "sphere",
        scale: clamp(1.05 + (1 - state.compaction) * 0.45, 1.05, 1.6),
        color: mixColor(0x9ec9ff, 0xe8f4ff, 1 - state.compaction),
        mass: 1,
        stretch: { x: 1, y: 1.12, z: 1 },
        angularSpeed: 0.5,
        linearDamping: 0.02,
      };
    case "elongated":
      return {
        formId,
        label: "Elongated — kinetic bias stretches expression along travel.",
        shape: "cylinder",
        scale: 1,
        color: mixColor(0x3d5a80, 0x00b4d8, clamp(drift, 0, 1)),
        mass: 1,
        stretch: {
          x: clamp(1.15 + drift * 0.55, 1.15, 1.75),
          y: 0.55,
          z: 0.55,
        },
        angularSpeed: 0.15,
        linearDamping: 0.012,
      };
    case "fractured":
      return {
        formId,
        label: "Fractured — stress rewrote the phenotype.",
        shape: "icosahedron",
        scale: clamp(1.05 + state.stress * 0.45, 1.05, 1.6),
        color: mixColor(0x6b2dff, 0xff4d6d, state.stress),
        mass: 1,
        stretch: { x: 1, y: 1, z: 1 },
        angularSpeed: 2 + state.stress * 5,
        linearDamping: 0.02,
      };
    case "spread":
      return {
        formId,
        label: "Spread — high load plus kinetic energy flattened expression.",
        shape: "disc",
        scale: clamp(1.15 + drift * 0.25, 1.15, 1.5),
        color: mixColor(0x4a4338, 0x8a5a2b, state.compaction),
        mass: 1,
        stretch: { x: 1.35, y: 0.28, z: 1.35 },
        angularSpeed: 1.6,
        linearDamping: 0.05,
      };
    case "facultative":
    default:
      return {
        formId: "facultative",
        label: "Facultative — expression is open but uncommitted.",
        shape: "octahedron",
        scale: clamp(0.95 + drift * 0.15, 0.95, 1.2),
        color: mixColor(0x2b303b, 0x7b2cbf, clamp(state.openness, 0, 1)),
        mass: 1,
        stretch: { x: 1, y: 1, z: 1 },
        angularSpeed: 0.9,
        linearDamping: 0.03,
      };
  }
}

export function resolveEpigeneticExpression(
  knobs: EpigeneticControls,
  sample: PhysicalSample,
): { state: ExpressionState; formId: ExpressedFormId; recipe: TransformRecipe } {
  const state = resolveExpressionState(knobs, sample);
  const formId = pickExpressedForm(state, sample);
  const recipe = phenotype(formId, state);
  // Mass is a physical invariant of this demo. Expression changes geometry only.
  recipe.mass = sample.mass;
  return { state, formId, recipe };
}

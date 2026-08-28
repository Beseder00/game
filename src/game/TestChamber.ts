import {
  BoxGeometry,
  CanvasTexture,
  Group,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  type Scene,
} from "three";

function makeSignTexture(
  title: string,
  subtitle: string,
  width = 1024,
  height = 512,
): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#111111";
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = "#f0c419";
  ctx.lineWidth = 10;
  ctx.strokeRect(16, 16, width - 32, height - 32);

  ctx.fillStyle = "#f5f5f5";
  ctx.font = "bold 64px sans-serif";
  ctx.fillText(title, 48, 120);

  ctx.fillStyle = "#d0d0d0";
  ctx.font = "36px sans-serif";
  subtitle.split("\n").forEach((line, i) => {
    ctx.fillText(line, 48, 200 + i * 52);
  });

  const tex = new CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/** Industrial test chamber around the transformer. */
export function buildTestChamber(scene: Scene): Group {
  const root = new Group();

  const floor = new Mesh(
    new BoxGeometry(48, 0.4, 24),
    new MeshStandardMaterial({ color: 0x8a9099, roughness: 0.92, metalness: 0.05 }),
  );
  floor.position.y = -0.2;
  floor.receiveShadow = true;
  root.add(floor);

  const wall = new Mesh(
    new BoxGeometry(48, 14, 0.4),
    new MeshStandardMaterial({ color: 0x9aa1aa, roughness: 0.9 }),
  );
  wall.position.set(0, 6.8, -8);
  wall.receiveShadow = true;
  root.add(wall);

  for (const z of [-1.6, 1.6]) {
    const stripe = new Mesh(
      new BoxGeometry(36, 0.02, 0.18),
      new MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 }),
    );
    stripe.position.set(0, 0.02, z);
    root.add(stripe);
  }

  for (const x of [-7, -4, 4, 7]) {
    const arrow = new Mesh(
      new BoxGeometry(1.2, 0.03, 0.35),
      new MeshStandardMaterial({
        color: 0xf0c419,
        emissive: 0xf0c419,
        emissiveIntensity: 0.15,
      }),
    );
    arrow.position.set(x, 0.03, 0);
    root.add(arrow);
  }

  // Create-object bay (left)
  const bay = new Group();
  const housing = new Mesh(
    new BoxGeometry(2.2, 2.2, 2.2),
    new MeshStandardMaterial({ color: 0x22262e, roughness: 0.45, metalness: 0.4 }),
  );
  housing.castShadow = true;
  bay.add(housing);
  const aperture = new Mesh(
    new BoxGeometry(0.35, 0.9, 0.9),
    new MeshStandardMaterial({
      color: 0x6b2dff,
      emissive: 0x7c4dff,
      emissiveIntensity: 0.9,
    }),
  );
  aperture.position.x = 1.15;
  bay.add(aperture);
  bay.position.set(-11, 2.6, 0);
  root.add(bay);

  const beam = new Mesh(
    new BoxGeometry(18, 0.08, 0.08),
    new MeshStandardMaterial({
      color: 0x7b2cbf,
      emissive: 0x9b5cff,
      emissiveIntensity: 0.7,
      transparent: true,
      opacity: 0.55,
    }),
  );
  beam.position.set(-2, 2.6, 0);
  root.add(beam);

  const mainSign = new Mesh(
    new PlaneGeometry(7.5, 3.2),
    new MeshStandardMaterial({
      map: makeSignTexture(
        "CONTROL POINT TRANSFORMER",
        "Pass config → object transforms\nChange form. Preserve motion.",
      ),
      roughness: 0.8,
    }),
  );
  mainSign.position.set(0, 8.2, -7.7);
  root.add(mainSign);

  const createSign = new Mesh(
    new PlaneGeometry(4.2, 1.8),
    new MeshStandardMaterial({
      map: makeSignTexture("1. CREATE OBJECT", "Then send through transformer"),
      roughness: 0.8,
    }),
  );
  createSign.position.set(-10.5, 5.4, -7.7);
  root.add(createSign);

  const outSign = new Mesh(
    new PlaneGeometry(4.2, 1.8),
    new MeshStandardMaterial({
      map: makeSignTexture("3. TRANSFORMED", "Output uses transformer config"),
      roughness: 0.8,
    }),
  );
  outSign.position.set(8.5, 5.4, -7.7);
  root.add(outSign);

  scene.add(root);
  return root;
}

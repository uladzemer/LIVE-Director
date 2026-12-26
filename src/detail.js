import { BufferAttribute, BufferGeometry, Vector3 } from "three";

// Refine only foreground meshes. Opposite corners of an internal edge share
// one midpoint. Open boundaries stay linear to keep UV and material seams shut.
export function refine(source) {
  const attrs = source.attributes,
    count = attrs.position.count,
    indices = source.index.array;
  const edges = new Map(),
    pairs = [],
    refs = [];
  const output = new Uint16Array(indices.length * 4);
  function edge(a, b) {
    const key = a < b ? a * count + b : b * count + a;
    if (edges.has(key)) {
      const i = edges.get(key);
      refs[i]++;
      return i + count;
    }
    const i = pairs.length;
    edges.set(key, i);
    pairs.push([a, b]);
    refs.push(1);
    return i + count;
  }
  for (let j = 0; j < indices.length; j += 3) {
    const a = indices[j],
      b = indices[j + 1],
      c = indices[j + 2];
    const u = edge(a, b),
      v = edge(b, c),
      w = edge(c, a);
    output.set([a, u, w, b, v, u, c, w, v, u, v, w], j * 4);
  }
  const total = count + pairs.length;
  if (total > 65535) return source;
  const mesh = new BufferGeometry();
  function interpolated(attr) {
    const n = attr.itemSize,
      buf = new attr.array.constructor(total * n);
    buf.set(attr.array);
    for (let i = 0; i < pairs.length; i++) {
      const [a, b] = pairs[i];
      for (let j = 0; j < n; j++)
        buf[(i + count) * n + j] = (buf[a * n + j] + buf[b * n + j]) * 0.5;
    }
    const result = new BufferAttribute(buf, n, attr.normalized);
    result.name = attr.name;
    return result;
  }
  for (const name in attrs) mesh.setAttribute(name, interpolated(attrs[name]));
  mesh.setIndex(new BufferAttribute(output, 1));
  const { position, normal, skinWeight, skinIndex } = mesh.attributes;
  const line = new Vector3(),
    n0 = new Vector3(),
    n1 = new Vector3(),
    mid = new Vector3(),
    temp = new Vector3();
  const weights = new Map();
  for (let i = 0; i < pairs.length; i++) {
    const [a, b] = pairs[i],
      c = count + i;
    // Project the midpoint toward both endpoint tangent planes. Suppress
    // curvature at hard folds and on edges spanning the inside of the mouth.
    n0.fromBufferAttribute(normal, a);
    n1.fromBufferAttribute(normal, b);
    line
      .fromBufferAttribute(position, b)
      .sub(temp.fromBufferAttribute(position, a));
    if (refs[i] === 2 && n0.dot(n1) > 0.45) {
      mid.fromBufferAttribute(position, c);
      mid
        .addScaledVector(n0, -0.105 * line.dot(n0))
        .addScaledVector(n1, 0.105 * line.dot(n1));
      position.setXYZ(c, mid.x, mid.y, mid.z);
    }
    mid.addVectors(n0, n1).normalize();
    normal.setXYZ(c, mid.x, mid.y, mid.z);
    // Average bone contributions by joint, not by slot.
    weights.clear();
    for (const v of [a, b])
      for (let k = 0; k < 4; k++) {
        const joint = skinIndex.getComponent(v, k),
          w = skinWeight.getComponent(v, k);
        if (w > 0) weights.set(joint, (weights.get(joint) || 0) + w);
      }
    const list = Array.from(weights)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4);
    const sum = list.reduce((s, j) => s + j[1], 0) || 1;
    for (let k = 0; k < 4; k++) {
      skinIndex.setComponent(c, k, list[k]?.[0] ?? 0);
      skinWeight.setComponent(c, k, (list[k]?.[1] ?? 0) / sum);
    }
  }
  mesh.morphTargetsRelative = source.morphTargetsRelative;
  for (const key in source.morphAttributes)
    mesh.morphAttributes[key] = source.morphAttributes[key].map(interpolated);
  return mesh;
}

// The front strips of Business_Male_03 end in a straight line just above
// the brow. Blend their roots with the hair already on the head texture.
// The source FBX uses local Z as height in centimetres.
export function softenHairline(geometry) {
  const { position } = geometry.attributes;
  const rgba = new Float32Array(position.count * 4).fill(1);
  for (let i = 0; i < position.count; i++) {
    const height = position.getZ(i);
    rgba[4 * i + 3] = Math.max(0.025, Math.min(1, (height - 177.66) / 2.46));
  }
  geometry.setAttribute("color", new BufferAttribute(rgba, 4));
}

// The Rocketbox head UV sheet places both corneas on a shared island.
// A narrower specular lobe here keeps catchlights distinct from skin.
export function skin(shader) {
  shader.fragmentShader = shader.fragmentShader
    .replace(
      "#include <roughnessmap_fragment>",
      `
 #include <roughnessmap_fragment>
 vec2 irisUv=(vMapUv-vec2(.2636,.068))*16.;
 float eye=1.-smoothstep(.87,.94,length(irisUv));
 float iris=1.-smoothstep(.212,.281,length(irisUv));
 float pupil=1.-smoothstep(.075,.127,length(irisUv));
 float lips=1.-smoothstep(.67,1.,length((vMapUv-vec2(.5,.597))*vec2(16.,41.)));
 float skinMask=smoothstep(.4,.77,diffuseColor.r/(diffuseColor.g+.025)-.59)*step(.28,vMapUv.y);
 roughnessFactor=mix(roughnessFactor,.43,lips);
 roughnessFactor=mix(roughnessFactor,.275,eye);
 diffuseColor.rgb*=mix(vec3(1.),vec3(.84,.87,.94),eye);
 diffuseColor.rgb*=(1.-.31*iris-.38*pupil)*(1.-.23*eye*smoothstep(.01,.155,irisUv.y));
 `,
    )
    .replace(
      "#include <opaque_fragment>",
      `
 // Warm diffuse fill along grazing contours, without tinting hair or teeth.
 float facing=clamp(dot(normal,normalize(vViewPosition)),0.,1.);
 outgoingLight+=diffuseColor.rgb*skinMask*(1.-facing)*vec3(.13,.042,.029);
 // Rectangular reflection of the soft key in each curved cornea.
 vec3 reflection=reflect(-normalize(vViewPosition),normal);
 vec2 softbox=(reflection.xy-vec2(-.23,.33))*vec2(5.1,7.3);
 float glint=1.-smoothstep(.42,1.22,length(softbox));
 outgoingLight+=eye*glint*vec3(.54,.57,.64);
 #include <opaque_fragment>
 `,
    );
}

import init from './build/subdivision.mjs';

function vector(Type, values) {
  const result = new Type();
  try {
    for (const value of values) result.push_back(value);
    return result;
  } catch (error) {
    result.delete();
    throw error;
  }
}

function refine(module, positions, indices, faceSizes, level) {
  const owned = [];
  const input = (Type, values) => {
    const result = vector(Type, values);
    owned.push(result);
    return result;
  };
  try {
    const points = input(module.FloatVector, positions);
    const sizes = input(module.IntVector, faceSizes);
    const corners = input(module.IntVector, indices);
    const result = module.subdivide(points, sizes, corners, level);
    const { positions: xyz, counts, indices: refined } = result;
    owned.push(xyz, counts, refined);
    if (result.error) throw Error('OpenSubdiv rejected mesh: ' + result.error);
    return {
      positions: Float32Array.from({ length: xyz.size() }, (_, i) => xyz.get(i)),
      counts: Uint32Array.from({ length: counts.size() }, (_, i) => counts.get(i)),
      indices: Uint32Array.from({ length: refined.size() }, (_, i) => refined.get(i))
    };
  } finally {
    for (const value of owned.reverse()) value.delete();
  }
}


function polygonLoops(indices, uvIndices, polygons) {
  const groups = new Map();
  for (let i = 0; i < polygons.length; i++) {
    const id = polygons[i] ?? Symbol();
    if (!groups.has(id)) groups.set(id, []);
    groups.get(id).push(i * 3);
  }

  const faceSizes = [], corners = [], uvCorners = [];
  for (const triangles of groups.values()) {
    if (triangles.length === 1) {
      const start = triangles[0];
      corners.push(...indices.subarray(start, start + 3));
      if (uvIndices.length) uvCorners.push(...uvIndices.subarray(start, start + 3));
      faceSizes.push(3);
      continue;
    }
    const boundary = new Map();
    for (const triangle of triangles) {
      for (let i = 0; i < 3; i++) {
        const a = triangle + i, b = triangle + (i + 1) % 3;
        const key = indices[a] + ',' + indices[b];
        const reverse = indices[b] + ',' + indices[a];
        const opposite = boundary.get(reverse);
        if (opposite) {
          if (uvIndices.length && (uvIndices[a] !== uvIndices[opposite[1]] || uvIndices[b] !== uvIndices[opposite[0]])) {
            throw Error('A polygon has a UV seam through its interior');
          }
          boundary.delete(reverse);
        } else {
          if (boundary.has(key)) throw Error('A polygon has inconsistent winding');
          boundary.set(key, [a, b]);
        }
      }
    }
    const outgoing = new Map([...boundary.values()].map(([a, b]) => [indices[a], [a, b]]));
    if (outgoing.size !== boundary.size || outgoing.size < 3) throw Error('Invalid polygon boundary');
    const start = outgoing.keys().next().value;
    let next = start;
    for (let i = 0; i < boundary.size; i++) {
      const edge = outgoing.get(next);
      if (!edge) throw Error('A polygon requires a single closed boundary');
      const [a, b] = edge;
      corners.push(indices[a]);
      if (uvIndices.length) uvCorners.push(uvIndices[a]);
      outgoing.delete(next);
      next = indices[b];
    }
    if (next !== start) throw Error('A polygon requires a closed boundary');
    faceSizes.push(boundary.size);
  }
  return { faceSizes, corners, uvCorners };
}

self.onmessage = async ({ data }) => {
  try {
    const module = await init();
    const { positions, indices, uvPositions, uvIndices, polygons, level } = data;
    const { faceSizes, corners, uvCorners } = polygonLoops(indices, uvIndices, polygons);
    const mesh = refine(module, positions, corners, faceSizes, level);
    const texture = uvIndices.length
      ? refine(module, uvPositions, uvCorners, faceSizes, level)
      : null;
    const transfer = Object.values(mesh).map(value => value.buffer);
    if (texture) transfer.push(...Object.values(texture).map(value => value.buffer));
    self.postMessage({ mesh, texture }, transfer);
  } catch (error) {
    self.postMessage({ error: error.message });
  }
};

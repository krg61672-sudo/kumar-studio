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

self.onmessage = async ({ data }) => {
  try {
    const module = await init();
    const { positions, indices, uvPositions, uvIndices, level } = data;
    const faceSizes = new Int32Array(indices.length / 3).fill(3);
    const mesh = refine(module, positions, indices, faceSizes, level);
    const texture = uvIndices.length
      ? refine(module, uvPositions, uvIndices, faceSizes, level)
      : null;
    const transfer = Object.values(mesh).map(value => value.buffer);
    if (texture) transfer.push(...Object.values(texture).map(value => value.buffer));
    self.postMessage({ mesh, texture }, transfer);
  } catch (error) {
    self.postMessage({ error: error.message });
  }
};

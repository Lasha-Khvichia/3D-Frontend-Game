import MeshoptDecoder from "@babylonjs/core/assets/meshopt/meshopt_decoder.js";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import { readGlb, type GlbFile } from "./readGlb";

/** glTF's numbers for the two kinds of value Blender writes here. */
const FLOAT = 5126;
const UNSIGNED_SHORT = 5123;
const UNSIGNED_BYTE = 5121;

/**
 * Fetches a model made by `tools/blender/` and unpacks its geometry: one
 * `VertexData` per detail level, under the name the script gave it.
 *
 * Only geometry is in the file, so this is all a loader has to do. Babylon's
 * own glTF loader does far more and adds 270 KB to the compressed download, a
 * third on top of the whole engine, mostly for materials this game cannot
 * use: cloud shadows, lamp light, mist and snow are plugins on standard
 * materials, and that loader makes another kind.
 */
export async function loadModel(path: string): Promise<Map<string, VertexData>> {
  const file = await fetchModel(path);
  return new Map(
    file.json.nodes.map((node) => {
      if (node.mesh === undefined || node.translation || node.rotation || node.scale) {
        throw new Error(`${path}: ${node.name} must be a mesh with its transform applied`);
      }
      return [node.name, levelGeometry(file, node.mesh)];
    }),
  );
}

/** The file itself, and the decoder ready for it. */
export async function fetchModel(path: string): Promise<GlbFile> {
  const [response] = await Promise.all([
    fetch(`${import.meta.env.BASE_URL}${path}`),
    MeshoptDecoder.ready,
  ]);
  if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`);
  return readGlb(await response.arrayBuffer());
}

/**
 * Which bones move each point of a mesh, four numbers to a point, and how much
 * of the move each one gives. The numbers count through the file's own bones.
 */
export function boneShares(
  file: GlbFile,
  mesh: number,
): { bones: Uint8Array; shares: Float32Array } {
  const { attributes } = file.json.meshes[mesh]!.primitives[0]!;
  const { JOINTS_0: bones } = attributes;
  if (bones === undefined) throw new Error("a body needs bones");
  return {
    bones: new Uint8Array(unpack(file, bones, UNSIGNED_BYTE)),
    shares: floats(file, attributes.WEIGHTS_0),
  };
}

/**
 * One level, turned from glTF's right-handed space into the game's
 * left-handed one by mirroring Z. Mirroring also turns every triangle's
 * winding over, which is exactly the way round Babylon wants it.
 */
export function levelGeometry(file: GlbFile, mesh: number): VertexData {
  const { attributes, indices } = file.json.meshes[mesh]!.primitives[0]!;
  const data = new VertexData();
  data.positions = mirrored(floats(file, attributes.POSITION));
  data.normals = mirrored(floats(file, attributes.NORMAL));
  data.uvs = floats(file, attributes.TEXCOORD_0);
  if (attributes.COLOR_0 !== undefined) data.colors = shades(file, attributes.COLOR_0);
  data.indices = new Uint16Array(unpack(file, indices, UNSIGNED_SHORT));
  return data;
}

function mirrored(points: Float32Array): Float32Array {
  for (let z = 2; z < points.length; z += 3) points[z] = -points[z]!;
  return points;
}

function floats(file: GlbFile, accessor: number | undefined): Float32Array {
  if (accessor === undefined)
    throw new Error("a model needs positions, normals and UVs, and a body its shares");
  return new Float32Array(unpack(file, accessor, FLOAT));
}

/**
 * A colour for each point, which only some models have. Blender packs
 * everything else and writes these plain: four whole numbers to a point.
 */
function shades({ json, binary }: GlbFile, index: number): Float32Array {
  const { bufferView, byteOffset, componentType, count } = json.accessors[index]!;
  const view = json.bufferViews[bufferView]!;
  const plain = view.buffer === 0 && !view.extensions && !view.byteStride && !byteOffset;
  if (!plain || componentType !== UNSIGNED_SHORT) {
    throw new Error("a model's colours must be as Blender writes them");
  }
  const from = binary.byteOffset + (view.byteOffset ?? 0);
  // A copy: the numbers may lie at an odd place in the file, where they cannot be read as they are.
  const whole = new Uint16Array(binary.buffer.slice(from, from + count * 8));
  return Float32Array.from(whole, (value) => value / 65535);
}

/** The bytes of one list of numbers, decoded. Anything the scripts do not write is refused out loud. */
function unpack({ json, binary }: GlbFile, index: number, type: number): ArrayBuffer {
  const accessor = json.accessors[index]!;
  const packed = json.bufferViews[accessor.bufferView]?.extensions?.EXT_meshopt_compression;
  if (!packed || packed.buffer !== 0 || accessor.byteOffset || accessor.componentType !== type) {
    throw new Error("a model must be exported by tools/blender/bake_model.py");
  }
  const { byteOffset = 0, byteLength, byteStride, count, mode, filter } = packed;
  const bytes = new Uint8Array(count * byteStride);
  const source = binary.subarray(byteOffset, byteOffset + byteLength);
  MeshoptDecoder.decodeGltfBuffer(bytes, count, byteStride, source, mode, filter);
  return bytes.buffer;
}

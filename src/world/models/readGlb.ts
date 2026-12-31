/** How one block of numbers was packed by meshopt. */
type PackedView = {
  readonly buffer: number;
  readonly byteOffset?: number;
  readonly byteLength: number;
  readonly byteStride: number;
  readonly count: number;
  readonly mode: string;
  readonly filter?: string;
};

type Accessor = {
  readonly bufferView: number;
  readonly byteOffset?: number;
  readonly componentType: number;
  readonly count: number;
};

/** The parts of a glTF file this game reads. Blender writes more; none of it is used. */
export type GltfJson = {
  readonly nodes: readonly {
    readonly name: string;
    readonly mesh?: number;
    readonly translation?: readonly number[];
    readonly rotation?: readonly number[];
    readonly scale?: readonly number[];
  }[];
  /** A body's bones, as places in `nodes`. */
  readonly skins?: readonly { readonly joints: readonly number[] }[];
  readonly meshes: readonly {
    readonly primitives: readonly {
      readonly attributes: Readonly<Record<string, number>>;
      readonly indices: number;
    }[];
  }[];
  readonly accessors: readonly Accessor[];
  readonly bufferViews: readonly {
    readonly buffer: number;
    readonly byteOffset?: number;
    readonly byteStride?: number;
    readonly extensions?: { readonly EXT_meshopt_compression?: PackedView };
  }[];
};

export type GlbFile = { readonly json: GltfJson; readonly binary: Uint8Array };

/** "glTF", and the two kinds of chunk, as the little-endian numbers they are stored as. */
const MAGIC = 0x46546c67;
const JSON_CHUNK = 0x4e4f534a;
const BINARY_CHUNK = 0x004e4942;

/** Splits a GLB into its description and its numbers: a 12-byte header, then the two chunks. */
export function readGlb(file: ArrayBuffer): GlbFile {
  const view = new DataView(file);
  if (file.byteLength < 20 || view.getUint32(0, true) !== MAGIC) throw new Error("not a GLB file");
  const jsonLength = view.getUint32(12, true);
  const binaryAt = 20 + jsonLength;
  if (
    view.getUint32(16, true) !== JSON_CHUNK ||
    view.getUint32(binaryAt + 4, true) !== BINARY_CHUNK
  ) {
    throw new Error("a GLB without its two chunks");
  }
  const json = JSON.parse(
    new TextDecoder().decode(new Uint8Array(file, 20, jsonLength)),
  ) as GltfJson;
  return { json, binary: new Uint8Array(file, binaryAt + 8, view.getUint32(binaryAt, true)) };
}

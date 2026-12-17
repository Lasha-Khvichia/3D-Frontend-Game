/**
 * The meshopt decoder that Babylon ships inside its own package, which has no
 * types. Importing it from there means nothing is fetched from Babylon's
 * servers while the game runs, and no package is added for it.
 */
declare module "@babylonjs/core/assets/meshopt/meshopt_decoder.js" {
  const MeshoptDecoder: {
    /** Settles once the decoder can be called. */
    readonly ready: Promise<void>;
    decodeGltfBuffer(
      target: Uint8Array,
      count: number,
      stride: number,
      source: Uint8Array,
      mode: string,
      filter?: string,
    ): void;
  };
  export default MeshoptDecoder;
}

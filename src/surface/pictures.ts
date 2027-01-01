import { LinearFilter, LinearMipmapLinearFilter, NoColorSpace, Texture, type WebGLRenderer } from "three";

/** The project pictures, taken from the page's own <img> elements so nothing is downloaded twice. */
export class Pictures {
  private readonly held = new Map<HTMLImageElement, Texture | "loading">();
  constructor(private readonly renderer: WebGLRenderer, private readonly ready: () => void) {}

  /** The texture, or null while it is on its way. Decoding happens off the main thread. */
  get(image: HTMLImageElement | undefined): Texture | null {
    if (!image) return null;
    const have = this.held.get(image);
    if (have) return have === "loading" ? null : have;
    if (!image.complete || !image.naturalWidth) {
      if (!image.dataset.waiting) {
        image.dataset.waiting = "true";
        image.addEventListener("load", this.ready, { once: true });
      }
      return null;
    }
    this.held.set(image, "loading");
    createImageBitmap(image, { imageOrientation: "flipY", premultiplyAlpha: "none" }).then((bitmap) => {
      if (this.held.get(image) !== "loading") return bitmap.close();
      const t = new Texture(bitmap as unknown as HTMLImageElement);
      t.flipY = false;
      t.colorSpace = NoColorSpace;
      t.minFilter = LinearMipmapLinearFilter;
      t.magFilter = LinearFilter;
      t.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
      t.needsUpdate = true;
      // Uploaded now, while the picture is still off screen, not in the frame that needs it.
      this.renderer.initTexture(t);
      this.held.set(image, t);
      this.ready();
    }).catch(() => this.held.delete(image));
    return null;
  }

  /** Lets go of pictures whose page has gone. */
  prune() {
    for (const [image, t] of this.held) if (!image.isConnected) { if (t !== "loading") this.release(t); this.held.delete(image); }
  }

  private release(t: Texture) {
    t.dispose();
    (t.image as unknown as ImageBitmap).close?.();
  }

  dispose() {
    for (const t of this.held.values()) if (t !== "loading") this.release(t);
    this.held.clear();
  }
}

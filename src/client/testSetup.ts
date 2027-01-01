import { beforeEach } from "vitest";

// jsdom lacks these browser features, which publik's bug report module uses.
if (typeof window !== "undefined") {
  // The address says which screen is open, and it would carry over from one test to the next.
  // Most tests are about the drill, so they begin there.
  beforeEach(() => history.replaceState(null, "", "/#/drill"));
  window.scrollTo = (() => Promise.resolve()) as never;
  window.matchMedia ??= ((query: string) => ({ matches: false, media: query, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia;
  document.elementsFromPoint ??= () => [];
  HTMLCanvasElement.prototype.getContext = (() => ({ clearRect() {}, fillRect() {}, getImageData: () => ({ data: [255, 255, 255, 255] }) })) as never;
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
    this.open = false;
    this.dispatchEvent(new Event("close"));
  };
}

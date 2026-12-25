declare global {
  interface Window {
    /** From publik's embed.js. */
    Publik?: { signIn(options: { embedUrl: string }): Promise<{ signedIn: boolean }> };
  }
}

/** Loads publik's sign-in script. Called only after someone presses the button, so nobody else's browser contacts publik. */
export function loadPublik(src: string): Promise<NonNullable<Window["Publik"]>> {
  return new Promise((resolve, reject) => {
    if (window.Publik) return resolve(window.Publik);
    const script = document.createElement("script");
    const fail = () => {
      script.remove();
      reject(new Error("publik's sign-in script did not load."));
    };
    const timer = setTimeout(fail, 10_000);
    script.onload = () => {
      clearTimeout(timer);
      if (window.Publik) resolve(window.Publik);
      else fail();
    };
    script.onerror = () => {
      clearTimeout(timer);
      fail();
    };
    script.src = src;
    document.head.append(script);
  });
}

// Keeps every unit test off the network. A test that needs answers replaces `fetch`, as with `stubFetch`.

const offline = (what: string) => new Error(`A unit test asked for ${what} without replacing it, and unit tests have no network.`);

globalThis.fetch = (input) => Promise.reject(offline(`fetch ${input instanceof Request ? input.url : input}`));
globalThis.XMLHttpRequest = class extends XMLHttpRequest {
  override open(method: string, url: string | URL): void {
    throw offline(`XMLHttpRequest ${method} ${url}`);
  }
};

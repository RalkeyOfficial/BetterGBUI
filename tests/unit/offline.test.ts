import { expect, it } from 'vitest';

it('a unit test cannot reach the network by accident', async () => {
  await expect(fetch('http://127.0.0.1:9/')).rejects.toThrow('fetch http://127.0.0.1:9/ without replacing it');
  await expect(window.fetch('http://127.0.0.1:9/')).rejects.toThrow('unit tests have no network');
  expect(() => new XMLHttpRequest().open('GET', 'http://127.0.0.1:9/')).toThrow('XMLHttpRequest GET http://127.0.0.1:9/ without replacing it');
});

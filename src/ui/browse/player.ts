import { reactive } from 'vue';

/** The one sound that plays. Starting another stops it. */
export const player = reactive({ key: '', playing: false, failed: false, time: 0, length: 0, volume: 0.7 });

let audio: HTMLAudioElement | undefined;

function sound(): HTMLAudioElement {
  if (audio) return audio;
  audio = new Audio();
  audio.volume = player.volume;
  audio.addEventListener('timeupdate', () => (player.time = audio!.currentTime));
  audio.addEventListener('durationchange', () => (player.length = Number.isFinite(audio!.duration) ? audio!.duration : 0));
  for (const type of ['play', 'pause', 'ended']) audio.addEventListener(type, () => (player.playing = !audio!.paused));
  audio.addEventListener('error', () => {
    player.playing = false;
    player.failed = true;
  });
  return audio;
}

/** Gets a sound ready without playing it, unless another one plays. */
export function readySound(key: string, url: string): void {
  if (player.playing) return;
  const element = sound();
  Object.assign(player, { key, failed: false, time: 0, length: 0 });
  element.preload = 'metadata';
  element.src = url;
}

export function toggleSound(key: string, url: string): void {
  const element = sound();
  if (player.key !== key || player.failed) {
    Object.assign(player, { key, failed: false, time: 0, length: 0 });
    element.src = url;
  } else if (!element.paused) return element.pause();
  // Being stopped by the next sound is not a failure.
  element.play().catch(() => {});
}

export function stopSound(): void {
  audio?.pause();
  player.key = '';
}

export function seekTo(time: number): void {
  if (audio) audio.currentTime = time;
}

export function setVolume(volume: number): void {
  player.volume = volume;
  if (audio) audio.volume = volume;
}

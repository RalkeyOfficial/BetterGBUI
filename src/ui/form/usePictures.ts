import { reactive, ref, type Ref } from 'vue';
import { ApiError } from '../../api/client';
import { uploadPicture } from '../../api/writing';
import type { LongText, PostValues } from '../../form/values';

export type { LongText };
/** Where such a text is written now. */
interface Pad {
  putPicture(url: string): void;
}

/** The names of pictures that are on their way to a text. */
export type Waiting = Partial<Record<LongText, string[]>>;

/** Uploads pictures for the long texts of a post. This goes on while another step is on screen. `lost` were on their way when the page was closed. */
export function usePictures(values: Ref<PostValues>, lost: Waiting = {}) {
  const start = (of: LongText) => ({ busy: 0, refused: (lost[of] ?? []).map((name) => `${name} was not added, because the page was closed before it was there.`) });
  /** How many are on their way, and why others were not added. */
  const states = reactive<Record<LongText, ReturnType<typeof start>>>({ body: start('body'), notes: start('notes'), install: start('install'), asks: start('asks') });
  const waiting = ref<Waiting>({});
  const wait = (of: LongText, names: string[]) => {
    const { [of]: _, ...others } = waiting.value;
    waiting.value = names.length ? { ...others, [of]: names } : others;
  };
  const pads = new Map<LongText, Pad>();

  async function add(of: LongText, files: File[]): Promise<void> {
    const state = states[of];
    state.refused = [];
    state.busy += files.length;
    wait(of, [...(waiting.value[of] ?? []), ...files.map(({ name }) => name)]);
    // One after the other, so they stand in the order they were chosen.
    for (const file of files) {
      try {
        const { url } = await uploadPicture(file);
        const pad = pads.get(of);
        if (pad) pad.putPicture(url);
        else values.value[of] += Object.assign(document.createElement('img'), { src: url }).outerHTML;
      } catch (error) {
        state.refused.push(`${file.name} was not added. ${(error instanceof ApiError && error.reason) || 'Try again in a moment.'}`);
      } finally {
        state.busy--;
        const left = [...(waiting.value[of] ?? [])];
        left.splice(left.indexOf(file.name), 1);
        wait(of, left);
      }
    }
  }
  /** Gives pictures to this pad, until what it returns is called. */
  function show(of: LongText, pad: Pad): () => void {
    pads.set(of, pad);
    return () => void pads.delete(of);
  }
  const isBusy = () => Object.values(states).some(({ busy }) => busy > 0);
  return { states, waiting, add, show, isBusy };
}

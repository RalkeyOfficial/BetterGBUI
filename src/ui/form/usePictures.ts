import { reactive, type Ref } from 'vue';
import { ApiError } from '../../api/client';
import { uploadPicture } from '../../api/writing';
import type { PostValues } from '../../form/values';

/** The values that are a long text. */
export type LongText = 'body' | 'notes' | 'install' | 'asks';
/** Where such a text is written now. */
interface Pad {
  putPicture(url: string): void;
}

/** Uploads pictures for the long texts of a post. This goes on while another step is on screen. */
export function usePictures(values: Ref<PostValues>) {
  const start = () => ({ busy: 0, refused: [] as string[] });
  /** How many are on their way, and why others were not added. */
  const states = reactive<Record<LongText, ReturnType<typeof start>>>({ body: start(), notes: start(), install: start(), asks: start() });
  const pads = new Map<LongText, Pad>();

  async function add(of: LongText, files: File[]): Promise<void> {
    const state = states[of];
    state.refused = [];
    state.busy += files.length;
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
      }
    }
  }
  /** Gives pictures to this pad, until what it returns is called. */
  function show(of: LongText, pad: Pad): () => void {
    pads.set(of, pad);
    return () => void pads.delete(of);
  }
  const isBusy = () => Object.values(states).some(({ busy }) => busy > 0);
  return { states, add, show, isBusy };
}

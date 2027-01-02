import { onScopeDispose } from 'vue';
import type { useFiles } from './useFiles';

/** Whether files of the computer are dragged, and not something of the page. */
export const hasFiles = (event: DragEvent): boolean => event.dataTransfer?.types.includes('Files') ?? false;

/** Takes what is dropped or pasted anywhere on the page. */
export function useDrops({ drop, paste }: Pick<ReturnType<typeof useFiles>, 'drop' | 'paste'>): void {
  // Without this the browser opens the file in place of the page.
  function over(event: DragEvent): void {
    if (hasFiles(event)) event.preventDefault();
  }
  function dropped(event: DragEvent): void {
    if (!hasFiles(event)) return;
    // A long text takes pictures itself.
    const isTaken = event.defaultPrevented;
    event.preventDefault();
    const files: File[] = [];
    const folders: string[] = [];
    for (const item of event.dataTransfer!.items) {
      if (item.kind !== 'file') continue;
      // Not every browser gives a file for a folder.
      const entry = item.webkitGetAsEntry?.();
      const file = item.getAsFile();
      if (entry?.isDirectory) folders.push(entry.name);
      else if (file && !(isTaken && file.type.startsWith('image/'))) files.push(file);
    }
    if (files.length || folders.length) drop(files, folders);
  }
  function pasted(event: ClipboardEvent): void {
    const pictures = [...(event.clipboardData?.files ?? [])].filter((file) => file.type.startsWith('image/'));
    const field = (event.composedPath()[0] as Element).closest?.('input, textarea, [contenteditable]');
    // Programs such as Word put a picture of the text next to the text itself.
    const isText = field && (field.matches('[contenteditable]') || event.clipboardData!.types.includes('text/plain'));
    if (!pictures.length || isText || event.defaultPrevented) return;
    event.preventDefault();
    paste(pictures);
  }
  document.addEventListener('dragover', over);
  document.addEventListener('drop', dropped);
  document.addEventListener('paste', pasted);
  onScopeDispose(() => {
    document.removeEventListener('dragover', over);
    document.removeEventListener('drop', dropped);
    document.removeEventListener('paste', pasted);
  });
}

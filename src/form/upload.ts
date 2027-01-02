import { ApiError, fileSend } from '../api/client';
import { plainText } from '../nav/html';

// Pictures and files are uploaded before the form is sent. What GameBanana gives for each of them goes into the form.

/** GameBanana's own page cuts a larger file into pieces of this size. */
const PIECE = 1_048_576;
const PIECE_MS = 60_000;

const notTaken = (words: string) => new Error(words ? `GameBanana did not take it: ${words}` : 'GameBanana did not take it. Try again in a moment.');
const textOf = (value: unknown): string => (value && (typeof value === 'string' || typeof value === 'number') ? String(value) : '');

/** The reason in words for the one who uploads. */
function reasonFor(error: unknown): unknown {
  if (!(error instanceof ApiError)) return error;
  if (error.reason || (error.kind === 'http' && error.status! < 500)) return notTaken(error.reason);
  return new Error('GameBanana gave no answer. Try again in a moment.');
}

/** Sends one file or a piece of it, and gives what GameBanana says about it. `onAgain` hears that it was sent twice. */
async function send(path: string, [field, token]: [string, string], piece: Blob, name: string, signal: AbortSignal, headers?: Record<string, string>, onAgain = () => {}): Promise<any> {
  // Reading it first tells a file that is gone or a folder from a connection that fails.
  const bytes = await piece.arrayBuffer().catch(() => {
    throw new Error('This file cannot be read. Choose it again.');
  });
  const form = new FormData();
  form.append(field, token);
  form.append('files[]', new File([bytes], name, { type: piece.type }));
  const once = () => fileSend<any>(path, form, { timeoutMs: PIECE_MS * Math.ceil(piece.size / PIECE), signal }, headers);
  const answer = await once()
    .catch((error) => {
      if (!(error instanceof ApiError) || (error.kind !== 'network' && error.kind !== 'timeout')) throw error;
      // Nothing is posted by it, so it can be sent twice.
      onAgain();
      return once();
    })
    .catch((error) => Promise.reject(reasonFor(error)));
  const file = answer?.files?.[0];
  if (file?.error) throw notTaken(plainText(textOf(file.error)));
  return file;
}

function checkFilled(file: File): void {
  if (!file.size) throw new Error('This file is empty.');
}
const noReceipt = () => new Error('GameBanana gave no receipt for it. Try again.');

export async function sendPicture(file: File, token: string, signal: AbortSignal): Promise<{ ticket: string }> {
  checkFilled(file);
  const answer = await send('responders/jfu', ['d', token], file, file.name, signal);
  const ticket = textOf(answer?._sTicketId);
  if (!ticket) throw noReceipt();
  return { ticket };
}

/** `on` hears how much of it is there, from 0 to 1. */
export async function sendFile(file: File, token: string, signal: AbortSignal, on: (part: number) => void): Promise<{ row: string; receipt: string }> {
  checkFilled(file);
  // Half a letter cannot be written in an address.
  const disposition = `attachment; filename="${encodeURI(file.name.replace(/\p{Surrogate}/gu, '_'))}"`;
  let answer: any;
  let wasSentAgain = false;
  for (let start = 0; start < file.size; start += PIECE) {
    const end = Math.min(start + PIECE, file.size);
    const headers = file.size > PIECE ? { 'Content-Range': `bytes ${start}-${end - 1}/${file.size}`, 'Content-Disposition': disposition } : undefined;
    answer = await send('responders/jfuare', ['sdpid', token], file.slice(start, end, file.type), file.name, signal, headers, () => (wasSentAgain = true));
    on(end / file.size);
  }
  const [row, receipt] = [textOf(answer?._idFileRow), textOf(answer?._sUploadReceiptId)];
  if (!row || !receipt) throw noReceipt();
  // A piece that was sent twice can have arrived twice, so then the size has to be there.
  if ((answer._nFilesize || wasSentAgain) && Number(answer._nFilesize) !== file.size) throw new Error('GameBanana did not get all of it. Try again.');
  return { row, receipt };
}

/** The most letters of a version for GameBanana. */
const LONGEST = 15;
/** "-beta3", "rc1" or "b2". Other words behind a number belong to the name. */
const STAGE = /(?:[-_. ]?(?:alpha|beta|rc|pre|dev)(?:[-.]?\d{1,3})?|[a-c]\d{0,3})(?![a-z\d])/.source;
/** "1.5x" and "1.5 x" are a size. */
const NO_SIZE = /(?![.\d]*\s?[x×](?![a-z]))/.source;
const VERSION = new RegExp(`(?:(?:^|[^0-9a-z])v?(\\d+(?:\\.\\d+)+)${NO_SIZE}|[^a-z]v(\\d+)(?=${STAGE}|(?![0-9a-z.])))(${STAGE})?`, 'i');
/** The version in the name of a file. GameBanana takes the dots out of names, so it is read from the user's own file. */
export function versionIn(name: string): string {
  const [, dotted, whole, stage = ''] = VERSION.exec(name.replace(/\.[a-z0-9]+$/i, '')) ?? [];
  const version = dotted ?? whole ?? '';
  return version.length + stage.length > LONGEST ? version : version + stage;
}

import { link, nameFrom, picture, text } from './entries';

export interface Member {
  /** 0 for someone who is only named. */
  id: number;
  name: string;
  url: string;
  avatar: string;
  /** A second picture that shows while the mouse is on the first. */
  hoverAvatar: string;
  /** The picture some members have instead of their name in text. */
  namePicture: string;
  title: string;
  signature: string;
}

/** What everyone starts with, which says nothing about a member. */
const NO_TITLE = 'Bananite';

export function toMember(record: any): Member | null {
  const name = nameFrom(record?._sName);
  if (!name) return null;
  const title = text(record._sUserTitle);
  return {
    id: Number(record._idRow) || 0,
    name,
    url: link(record._sProfileUrl) || link(record._sUrl),
    avatar: picture(record._sHdAvatarUrl) || picture(record._sAvatarUrl),
    hoverAvatar: picture(record._sHdHovatarUrl) || picture(record._sHovatarUrl),
    namePicture: picture(record._sUpicUrl),
    title: text(record._sHonoraryTitle) || (title === NO_TITLE ? '' : title),
    signature: picture(record._sSigUrl),
  };
}

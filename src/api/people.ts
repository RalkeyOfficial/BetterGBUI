import { link, picture, text } from './entries';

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
  const name = text(record?._sName);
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

/** How a member made the titles of their posts look. Parts they did not choose are empty. */
export interface Look {
  font: string;
  color: string;
  hover: string;
  border: string;
  borderColor: string;
  borderHover: string;
}

const color = (value: unknown): string => (/^#([\da-f]{3}|[\da-f]{6})$/i.test(String(value)) ? String(value) : '');
const word = (value: unknown): string => (/^[\w -]{2,40}$/.test(String(value ?? '')) && !/^(default|none)$/i.test(String(value)) ? String(value) : '');

export function toLook(shaper: any): Look | null {
  const look = {
    font: word(shaper?._sFont),
    color: color(shaper?._sTextColor),
    hover: color(shaper?._sTextHoverColor),
    border: word(shaper?._sBorderStyle),
    borderColor: color(shaper?._sBorderColor),
    borderHover: color(shaper?._sBorderHoverColor),
  };
  return look.font || look.color || look.border ? look : null;
}

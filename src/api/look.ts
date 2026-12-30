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

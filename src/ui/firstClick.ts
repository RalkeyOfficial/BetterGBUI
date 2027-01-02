/** Whether this is no second half of a double click. What comes in the place of something that was taken out of a list stands under the mouse, and would go too. A key has no halves. */
export const isFirst = (event: MouseEvent): boolean => event.detail < 2;

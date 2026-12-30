import { expect, test } from 'vitest';
import { sectionOf } from '../../src/nav/sections';

const MODELS = [
  ...['App', 'Article', 'Blog', 'Bug', 'Club', 'Collection', 'Concept', 'Contest', 'Event', 'Game', 'Generator', 'Idea', 'Initiative', 'Jam'],
  ...['Member', 'Mod', 'Model', 'News', 'Poll', 'Project', 'Question', 'Request', 'Review', 'Script', 'Sound', 'Spray', 'StatusUpdate', 'Studio'],
  ...['Thread', 'Tool', 'Tutorial', 'Ware', 'Wiki', 'Wip'],
];

test('every section has an icon of its own', () => {
  const icons = MODELS.map((model) => sectionOf(model).icon);
  expect(icons.filter((icon, i) => icon === 'folder' || icons.indexOf(icon) !== i)).toEqual([]);
});

test('a section GameBanana adds later goes by its model name', () => expect(sectionOf('Widget')).toMatchObject({ name: 'Widgets', slug: 'widgets', icon: 'folder' }));

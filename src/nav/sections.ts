import { gb } from '../origin';
import type { NavLink } from './links';

// GameBanana's data feed only gives the model name of a section. These are its titles and paths.
const SECTIONS: Record<string, [title: string, path: string]> = {
  Mod: ['Mods', 'mods'],
  Wip: ['Works in progress', 'wips'],
  Sound: ['Sounds', 'sounds'],
  Spray: ['Sprays', 'sprays'],
  Tool: ['Tools', 'tools'],
  Script: ['Scripts', 'scripts'],
  Tutorial: ['Tutorials', 'tuts'],
  Question: ['Questions', 'questions'],
  Request: ['Requests', 'requests'],
  Thread: ['Threads', 'threads'],
  News: ['News', 'news'],
  Article: ['Articles', 'articles'],
  Blog: ['Blogs', 'blogs'],
  Concept: ['Concepts', 'concepts'],
  Project: ['Projects', 'projects'],
  Contest: ['Contests', 'contests'],
  Event: ['Events', 'events'],
  Jam: ['Jams', 'jams'],
  Poll: ['Polls', 'polls'],
  Ware: ['Wares', 'wares'],
  Wiki: ['Wikis', 'wikis'],
};

/** Links to the sections a game has, in our own order. Sections we do not know are left out. */
export function gameSections(gameId: number, models: string[]): NavLink[] {
  return Object.entries(SECTIONS)
    .filter(([model]) => models.includes(model))
    .map(([, [name, path]]) => ({ name, href: gb(`/${path}/games/${gameId}`) }));
}

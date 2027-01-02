import type { Component } from 'vue';
import type { PartKey } from '../parts';
import AiField from './AiField.vue';
import CategoryField from './CategoryField.vue';
import ChoiceField from './ChoiceField.vue';
import CreditsField from './CreditsField.vue';
import FilesField from './FilesField.vue';
import HelpersField from './HelpersField.vue';
import LicenseField from './LicenseField.vue';
import LineField from './LineField.vue';
import LinesField from './LinesField.vue';
import LockedField from './LockedField.vue';
import NeedsField from './NeedsField.vue';
import OneClickField from './OneClickField.vue';
import PickField from './PickField.vue';
import PicturesField from './PicturesField.vue';
import PortField from './PortField.vue';
import RatingsField from './RatingsField.vue';
import TagsField from './TagsField.vue';
import TextField from './TextField.vue';

interface Field {
  is: Component;
  props?: Record<string, unknown>;
  /** What the part says belongs to all of them together. A field that is the only one takes that itself, with `useHelp`. */
  several?: boolean;
}
/** What fills in each part. It finds everything else with `useForm`. A part that is not in this list says that it is not here yet. */
export const FIELDS: Partial<Record<PartKey, Field>> = {
  files: { is: FilesField, several: true },
  version: { is: LineField, props: { of: 'version', label: 'Version', hint: '1.0', max: 15, offer: ['1.0', '1.0, this is the first version'] } },
  alt: { is: LinesField, several: true, props: { of: 'alt', link: 'Link to the download', name: 'Name, such as GitHub' } },
  install: { is: TextField, props: { of: 'install', label: 'Installation Instructions' } },
  pics: { is: PicturesField, several: true },
  media: { is: LinesField, several: true, props: { of: 'media', link: 'Link' } },
  title: { is: LineField, props: { of: 'title', label: 'Mod Title', hint: 'For example: Ellen in her work clothes', max: 50, big: true } },
  subtitle: { is: LineField, props: { of: 'subtitle', label: 'Subtitle', hint: 'For example: Smaller numbers, so you can see the fight', max: 200 } },
  body: { is: TextField, props: { of: 'body', label: 'Body' } },
  notes: { is: TextField, props: { of: 'notes', label: 'DevNotes' } },
  studio: { is: PickField, props: { id: 'Studio', label: 'Studio' } },
  paid: { is: ChoiceField, props: { id: 'PaidContent', label: 'Paid Content' } },
  comments: { is: ChoiceField, props: { id: 'CommentsMode', label: 'Comments Mode' } },
  asks: { is: TextField, props: { of: 'asks', label: 'Comment Instructions' } },
  issues: { is: ChoiceField, props: { id: 'IssuesToggle', label: 'Issues' } },
  donations: { is: ChoiceField, props: { id: 'DonateToggle', label: 'Donations' } },
  ripe: { is: ChoiceField, props: { id: 'DonateRipeToggle', label: 'Donate Ripe Promo' } },
  toc: { is: ChoiceField, props: { id: 'TableOfContentsToggle', label: 'Table Of Contents' } },
  jam: { is: PickField, props: { id: 'Jam', label: 'Jam' } },
  contest: { is: PickField, props: { id: 'Contest', label: 'Contest' } },
  wip: { is: PickField, props: { id: 'Wip', label: 'WiP' } },
  project: { is: PickField, props: { id: 'Project', label: 'Project' } },
  locked: { is: LockedField },
  reqs: { is: NeedsField, several: true },
  oneclick: { is: OneClickField, several: true },
  category: { is: CategoryField, several: true },
  ratings: { is: RatingsField, several: true },
  tags: { is: TagsField, several: true },
  authors: { is: CreditsField, several: true },
  port: { is: PortField },
  ai: { is: AiField, several: true },
  helpers: { is: HelpersField, several: true },
  license: { is: LicenseField, several: true },
};

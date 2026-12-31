import { inWords } from '../../api/profile';
import { gb } from '../../origin';

/** GameBanana's form for each part of a profile that a member fills in. */
export const FORMS: Record<string, string> = {
  Bio: 'bio',
  ContactInfo: 'contactinfo',
  PcSpecs: 'pcspecs',
  SoftwareKit: 'softwarekit',
  Communities: 'communities',
  GamingDevices: 'gamingdevices',
  DonationMethods: 'donationmethods',
  Gsa: 'gsa',
  StaffProfile: 'staffprofile',
};
export const OWN_TEXT = 'profiletemplate';
export const LAYOUT = 'profilewysiwygeditor';
export const formHref = (form: string, id: number): string => gb(`/members/settings/${form}/${id}`);

const TITLES: Record<string, string> = { ContactInfo: 'Contact info', PcSpecs: 'PC specs', DonationMethods: 'Donate', Gsa: 'Announcement' };
export const factTitle = (part: string): string => TITLES[part] ?? inWords(part);

// The CPS "Codeplug Configuration" tree, in the order CPS shows it. A string is a section, a pair is a folder.
export const TREE = ['Radio Information', 'Radio Wide', 'Factory Overrides',
  ['Radio Ergonomics Configuration', ['Radio Ergonomics Wide', 'Personnel Accountability', 'Action Consolidation', 'Mission Critical Geofence', ['Controls', ['Buttons', 'Switches', 'Keypad', 'Accessory Buttons', 'Smart Key Fob Buttons', 'Menu Items']], 'Display', ['Noise Reduction Configuration', ['Radio Noise Reduction Profile', 'Accessory Noise Reduction Profile']], 'Radio Profiles', ['Tone Signaling Configuration', ['Tone Signaling List']], ['Voice Announcements', ['Voice Announcement Wide', 'Voice Announcement List', 'Site Selectable Alert List']]]],
  ['Secure Configuration', ['Secure Wide', 'ASTRO OTAR Profile', 'CA Certificates']],
  ['Emergency Configuration', ['Emergency Wide', 'Conventional Emergency Profiles', 'Trunking Emergency Profiles']],
  ['Data Configuration', ['Data Wide', 'Data Profiles']], 'Phone Wide',
  ['Conventional Configuration', ['Conventional Wide', 'MPL Configuration', 'Conventional Alias Lists', 'Repeater ID List', 'ASTRO Talkgroup List', 'Conventional System', 'Conventional Personality']],
  ['Trunking Configuration', ['Trunking Wide', 'Trunking System', 'Trunking Personality']],
  ['Call List Configuration', ['Call List Wide', 'Unified Call List', 'ASTRO 25 Trunking Hot List', 'Type II Trunking Hot List', 'ASTRO Conventional Hot List', 'MDC Conventional Hot List', 'Phone Hot List']],
  'Zone Channel Assignment', ['Scan Configuration', ['Scan Wide', 'Scan List']]];
export const flat = t => t.flatMap(x => typeof x === 'string' ? [x] : flat(x[1]));
export const ORDER = flat(TREE);
export const rank = r => { const i = ORDER.indexOf(r); return i < 0 ? 999 : i; };

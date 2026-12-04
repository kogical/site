export interface NavSection {
  id: string;
  label: string;
  shortTitle: string;
}

export const SECTIONS: NavSection[] = [
  { id: 'overview', label: 'Kogical', shortTitle: 'Workshop' },
  { id: 'colecto', label: 'Colecto', shortTitle: 'Mail' },
  { id: 'fluctus', label: 'Fluctus', shortTitle: 'Plasma' },
  { id: 'condite', label: 'Condite', shortTitle: 'Archive' },
];

export interface ColectoPillar {
  title: string;
  detail: string;
  meta: string;
}

export const COLECTO_PILLARS: ColectoPillar[] = [
  {
    title: 'New mail shows up right away',
    detail: 'Colecto is told about new messages the moment they arrive and keeps a copy on your device, so opening one never waits on the server.',
    meta: 'IMAP, SMTP, JMAP',
  },
  {
    title: 'Fits in on every system',
    detail: 'It follows the look of whatever it runs on, so it feels like a Windows app on Windows and an iPhone app on an iPhone.',
    meta: '6 platforms',
  },
  {
    title: 'A server, if you want one',
    detail: 'Run a small Colecto server and your mail keeps syncing while your laptop sleeps. It also gives you Colecto in the browser, and lets scripts and AI assistants read your mail within limits you set.',
    meta: 'Docker',
  },
  {
    title: 'Shady emails stay harmless',
    detail: 'Risky code in emails is stripped out, images from the web stay blocked so senders can\'t tell when you open their mail, and your passwords are stored encrypted.',
    meta: 'Rust core',
  },
];

export interface FluctusModule {
  name: string;
  kind: 'Panel widget' | 'Desktop effect' | 'For app developers' | 'QML module' | 'Rust library';
  summary: string;
  path: string;
  license: string;
}

export const FLUCTUS_ADDONS: FluctusModule[] = [
  {
    name: 'Fluctus Dock',
    kind: 'Panel widget',
    summary: 'A magnifying app dock that grows icons under your cursor, shows unread badges, and previews your windows.',
    path: 'dock/',
    license: 'Apache-2.0',
  },
  {
    name: 'Fluctus Battery',
    kind: 'Panel widget',
    summary: 'Battery levels for your laptop, phone, earbuds, mouse, and game controller in one place.',
    path: 'battery/',
    license: 'Apache-2.0',
  },
  {
    name: 'Fluctus Glass',
    kind: 'Desktop effect',
    summary: 'See-through glass that bends and splits light behind windows like a real glass lens.',
    path: 'glass/',
    license: 'GPL-3.0+ stub, Apache-2.0 core',
  },
];

export const FLUCTUS_LIBRARIES: FluctusModule[] = [
  {
    name: 'Glass client',
    kind: 'For app developers',
    summary: 'Negotiates with Fluctus Glass so an app or widget can mark which areas behind it should get glass.',
    path: 'libs/glassclient/',
    license: 'Apache-2.0',
  },
  {
    name: 'Kogical.LiquidGlass',
    kind: 'QML module',
    summary: 'QML components for adding the glass effect directly inside Qt and Plasma interfaces.',
    path: 'libs/liquidglass/',
    license: 'Apache-2.0',
  },
  {
    name: 'liquidglass',
    kind: 'Rust library',
    summary: 'Does the actual glass-bending and light refraction math behind the effect.',
    path: 'crates/liquidglass/',
    license: 'Apache-2.0',
  },
  {
    name: 'scintilla',
    kind: 'Rust library',
    summary: 'Powers Fluctus Battery by reading every battery on your computer, including Bluetooth devices and backup power units.',
    path: 'crates/scintilla/',
    license: 'Apache-2.0 / MIT',
  },
];

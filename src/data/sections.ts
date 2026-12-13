export interface NavSection {
  id: string;
  label: string;
  shortTitle: string;
}

export const SECTIONS: NavSection[] = [
  { id: 'overview', label: 'Kogical', shortTitle: 'Workshop' },
  { id: 'charon', label: 'Charon', shortTitle: 'Roblox' },
  { id: 'fluctus', label: 'Fluctus', shortTitle: 'Plasma' },
];

export interface FluctusModule {
  name: string;
  kind: 'Panel widget' | 'Desktop widget' | 'Desktop effect' | 'For app developers' | 'QML module' | 'Rust library';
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
    name: 'Fluctus Updater',
    kind: 'Desktop widget',
    summary: 'A desktop pet that tells you when Arch Linux needs updating. It sulks more the longer you wait, and security fixes go to the top of the list.',
    path: 'updater/',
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

export interface CharonPillar {
  title: string;
  detail: string;
  meta: string;
}

export const CHARON_PILLARS: CharonPillar[] = [
  {
    title: 'Plays in its own window',
    detail: 'Join live experiences in a normal desktop window, with full screen, mouse lock, chat, and sound.',
    meta: 'Wayland, PipeWire',
  },
  {
    title: 'The official client, unchanged',
    detail: "Charon downloads Roblox's own web client from Roblox's servers, the same one a browser would load, and runs it as is.",
    meta: 'WebAssembly',
  },
  {
    title: 'No browser underneath',
    detail: 'Graphics go straight to your graphics card and sound straight to your speakers, without a browser in the middle.',
    meta: 'WebGPU, Rust',
  },
  {
    title: 'Faster the second time',
    detail: 'The client and the files each game downloads are kept on disk, so launching again skips most of the wait.',
    meta: 'Local cache',
  },
];

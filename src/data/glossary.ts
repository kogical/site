export interface GlossaryEntry {
  title: string;
  summary: string;
  href: string;
  source: string;
}

export const GLOSSARY = {
  rust: {
    title: 'Rust',
    summary: 'A programming language focused on speed and memory safety, used for fast native apps and system tools.',
    href: 'https://en.wikipedia.org/wiki/Rust_(programming_language)',
    source: 'Wikipedia',
  },
  qt: {
    title: 'Qt',
    summary: 'A cross-platform toolkit for building native desktop and mobile interfaces in C++ and QML.',
    href: 'https://en.wikipedia.org/wiki/Qt_(software)',
    source: 'Wikipedia',
  },
  qml: {
    title: 'QML',
    summary: 'A declarative language in Qt for designing fluid user interfaces and desktop widgets.',
    href: 'https://en.wikipedia.org/wiki/QML',
    source: 'Wikipedia',
  },
  plasma: {
    title: 'KDE Plasma',
    summary: 'A customizable, open-source desktop environment for Linux.',
    href: 'https://en.wikipedia.org/wiki/KDE_Plasma',
    source: 'Wikipedia',
  },
  linux: {
    title: 'Linux',
    summary: 'An open-source family of operating systems used on desktops, servers, and phones.',
    href: 'https://en.wikipedia.org/wiki/Linux',
    source: 'Wikipedia',
  },
  docker: {
    title: 'Docker',
    summary: 'A tool that packages an app and everything it needs into an isolated container so it runs the same anywhere.',
    href: 'https://en.wikipedia.org/wiki/Docker_(software)',
    source: 'Wikipedia',
  },
  cmake: {
    title: 'CMake',
    summary: 'A build system generator that compiles C, C++, and Qt projects across different platforms.',
    href: 'https://en.wikipedia.org/wiki/CMake',
    source: 'Wikipedia',
  },
  just: {
    title: 'just',
    summary: 'A command runner for saving and running project-specific build and install recipes.',
    href: 'https://just.systems/',
    source: 'just.systems',
  },
  s3: {
    title: 'S3-compatible storage',
    summary: 'Cloud or self-hosted file storage that speaks the Amazon S3 API, such as Cloudflare R2, Backblaze B2, or MinIO.',
    href: 'https://en.wikipedia.org/wiki/Amazon_S3',
    source: 'Wikipedia',
  },
  node: {
    title: 'Node.js',
    summary: 'A runtime that lets JavaScript and TypeScript run outside the browser, for servers and tools.',
    href: 'https://en.wikipedia.org/wiki/Node.js',
    source: 'Wikipedia',
  },
  imap: {
    title: 'IMAP',
    summary: 'The standard protocol email apps use to read and stay in sync with messages stored on a mail server.',
    href: 'https://en.wikipedia.org/wiki/Internet_Message_Access_Protocol',
    source: 'Wikipedia',
  },
  smtp: {
    title: 'SMTP',
    summary: 'The standard internet protocol used to send outgoing email between servers and mail apps.',
    href: 'https://en.wikipedia.org/wiki/Simple_Mail_Transfer_Protocol',
    source: 'Wikipedia',
  },
  jmap: {
    title: 'JMAP',
    summary: 'A modern, fast JSON-based replacement for IMAP and SMTP designed for instant syncing and lower battery use.',
    href: 'https://en.wikipedia.org/wiki/JSON_Meta_Application_Protocol',
    source: 'Wikipedia',
  },
  roblox: {
    title: 'Roblox',
    summary: 'An online platform where people play and build games, called experiences, made by other players.',
    href: 'https://en.wikipedia.org/wiki/Roblox',
    source: 'Wikipedia',
  },
  wayland: {
    title: 'Wayland',
    summary: 'The modern way Linux desktops draw windows and handle keyboard and mouse input, replacing X11.',
    href: 'https://en.wikipedia.org/wiki/Wayland_(protocol)',
    source: 'Wikipedia',
  },
  pipewire: {
    title: 'PipeWire',
    summary: 'The service that handles audio and video streams on modern Linux desktops.',
    href: 'https://en.wikipedia.org/wiki/PipeWire',
    source: 'Wikipedia',
  },
  webassembly: {
    title: 'WebAssembly',
    summary: 'A compact program format that browsers can run at near-native speed, also usable outside the browser.',
    href: 'https://en.wikipedia.org/wiki/WebAssembly',
    source: 'Wikipedia',
  },
  webgpu: {
    title: 'WebGPU',
    summary: 'A modern graphics interface that lets web apps draw with the graphics card, similar to Vulkan or Metal.',
    href: 'https://en.wikipedia.org/wiki/WebGPU',
    source: 'Wikipedia',
  },
} as const satisfies Record<string, GlossaryEntry>;

export type GlossaryKey = keyof typeof GLOSSARY;

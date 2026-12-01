// All copy and the beat timeline live here. `range` is the slice of global
// scroll progress (0..1) each beat owns; ranges are contiguous and sum to 1.

export interface Beat {
  id: string;
  label: string;
  title: string;
  body: string;
  range: readonly [start: number, end: number];
}

export const beats = [
  {
    id: 'hero',
    label: '00 — Claude',
    title: 'Built to think it through.',
    body: 'Claude is an AI model made by Anthropic for careful work: reading closely, reasoning in steps, and writing code you can ship. Scroll to watch one structure assemble, open, and resolve.',
    range: [0, 0.12],
  },
  {
    id: 'foundation',
    label: '01 — Foundation',
    title: 'Everything rests on the base.',
    body: 'Character comes before capability. Claude is trained to be helpful and honest, and to say plainly when it is unsure. Those commitments are poured first, so everything above them can carry weight.',
    range: [0.12, 0.3],
  },
  {
    id: 'ascent',
    label: '02 — Ascent',
    title: 'Each floor holds the next.',
    body: 'Hard problems become a sequence of smaller ones. Claude plans, checks its own work, and revises before it answers, so every step is load-bearing rather than decorative.',
    range: [0.3, 0.55],
  },
  {
    id: 'cortex',
    label: '03 — Cortex',
    title: 'Open it up and look inside.',
    body: 'Extended thinking for multi-step problems. A context window large enough to hold a codebase, a contract set, or a year of tickets at once. Agentic coding that reads your repo, runs the tests, and opens the pull request.',
    range: [0.55, 0.72],
  },
  {
    id: 'reassembly',
    // Scene beat is REASSEMBLY (pieces snapping back in); the copy is Claude Code plugins.
    label: '04 — Plugins',
    title: 'Pieces that snap into place.',
    body: 'Claude Code plugins bundle slash commands, subagents, hooks, skills, and MCP servers into one install. Type /plugin, pick from a marketplace, and your team’s whole workflow arrives in a single step.',
    range: [0.72, 0.88],
  },
  {
    id: 'finale',
    label: '05 — Begin',
    title: 'Bring it something difficult.',
    body: 'Start a conversation in the app, or build with the API. Same model, same care.',
    range: [0.88, 1],
  },
] as const satisfies readonly Beat[];

export const ctas = {
  primary: { label: 'Try Claude', href: 'https://claude.ai' },
  secondary: { label: 'Read the docs', href: 'https://docs.claude.com' },
} as const;

export const navLinks = [
  { label: 'Foundation', href: '#foundation' },
  { label: 'Capabilities', href: '#cortex' },
  { label: 'Get started', href: '#finale' },
] as const;

export const disclaimer = 'Unofficial design demo. Not affiliated with or endorsed by Anthropic.';

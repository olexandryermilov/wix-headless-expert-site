// the one file to edit to make this template yours.

export const site = {
  name: 'Your Name',
  title: 'Claude, Wix & Base44 — workshops and consulting',
  tagline: 'I help teams ship faster with AI-assisted engineering, Wix Headless, and Base44.',
  description:
    'Workshops, consultancy hours and hands-on expertise in Claude (agentic coding), the Wix platform, and Base44. Book a session, request an invoice, or just say hi.',
  email: 'hello@example.com',
  // a short first-person intro rendered on the /about page
  aboutLead:
    'I\'m a software engineer running workshops and consulting on Claude, the Wix platform, and Base44. Replace this intro in src/config/site.ts.',
  socials: [
    { label: 'GitHub', url: 'https://github.com/your-handle' },
    { label: 'LinkedIn', url: 'https://www.linkedin.com/in/your-handle' },
    { label: 'X', url: 'https://x.com/your-handle' },
  ],
  pillars: [
    {
      key: 'claude',
      name: 'Claude & agentic coding',
      blurb:
        'Claude Code workflows, skills and MCP integrations, prompt & context engineering, and turning AI from autocomplete into a teammate.',
      accent: 'var(--accent-1)',
    },
    {
      key: 'wix',
      name: 'Wix platform',
      blurb:
        'Wix Headless, payments and checkout flows, bookings, forms and CMS — production experience building on the Wix platform.',
      accent: 'var(--accent-2)',
    },
    {
      key: 'base44',
      name: 'Base44',
      blurb:
        'From prompt to product: data modeling, integrations and monetization on Base44, and where vibe-coding needs real engineering.',
      accent: 'var(--accent-3)',
    },
  ],
} as const;

// fixed-price engagements offered on the /invoice page. the server-side
// /api/invoice route only accepts ids from this list, so visitors can never
// invoice themselves an arbitrary amount.
export const invoiceOfferings = [
  {
    id: 'team-workshop',
    name: 'Private team workshop (half day)',
    description: 'A private half-day workshop for your team on Claude, Wix Headless, or Base44 — agenda tailored to you.',
    price: '1200.00',
    currency: 'USD',
  },
  {
    id: 'consulting-pack-5',
    name: 'Consulting pack — 5 hours',
    description: 'Five consultancy hours to use within 3 months. Architecture reviews, pairing sessions, AI workflow audits.',
    price: '650.00',
    currency: 'USD',
  },
  {
    id: 'project-audit',
    name: 'Project audit',
    description: 'A written review of your AI setup, Wix Headless integration, or Base44 app, with concrete recommendations.',
    price: '400.00',
    currency: 'USD',
  },
] as const;

export type InvoiceOffering = (typeof invoiceOfferings)[number];

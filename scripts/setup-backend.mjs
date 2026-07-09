#!/usr/bin/env node
/**
 * one-command wix backend setup for this template.
 *
 * installs the wix apps (bookings, forms), then seeds:
 *   - bookings: categories, services (workshops as CLASS, consultancy as APPOINTMENT), class sessions
 *   - forms: the contact form (clean default form first)
 *   - cms: testimonials + experience collections with starter items
 *
 * finally writes src/config/wix-backend.json with the ids the frontend binds to
 * (formId + field targets). service/cms content is discovered live at runtime.
 *
 * usage:  node scripts/setup-backend.mjs
 * needs:  a logged-in wix cli session (npx @wix/cli login) and wix.config.json
 *         (created by `npm create @wix/new@latest -- headless` or `init`).
 * edit:   the SEED_* constants below to change what gets seeded.
 */

import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

// ---------------------------------------------------------------------------
// seed content — edit this section to make the template yours
// ---------------------------------------------------------------------------

const SEED_CATEGORIES = ['Workshops', 'Consulting'];

const SEED_SERVICES = [
  {
    type: 'CLASS',
    name: 'Claude & AI Engineering Workshop',
    tagLine: 'Ship faster with Claude and agentic coding',
    description:
      'A hands-on group workshop on getting real work out of Claude: agentic coding with Claude Code, prompt and context engineering, building skills and MCP integrations, and wiring AI into your team workflow. Bring a laptop and a real problem.',
    category: 'Workshops',
    capacity: 12,
    price: '299.00',
    sessions: [
      { date: '+5', from: '10:00:00', to: '13:00:00' },
      { date: '+12', from: '10:00:00', to: '13:00:00' },
    ],
  },
  {
    type: 'CLASS',
    name: 'Wix Headless Workshop',
    tagLine: 'Build on Wix business APIs from any frontend',
    description:
      'A practical group workshop on Wix Headless: bookings, stores, forms and CMS through the Wix SDK, managed Astro hosting, payments and checkout flows, and how to structure a production headless project end to end.',
    category: 'Workshops',
    capacity: 12,
    price: '299.00',
    sessions: [
      { date: '+6', from: '10:00:00', to: '13:00:00' },
      { date: '+13', from: '10:00:00', to: '13:00:00' },
    ],
  },
  {
    type: 'CLASS',
    name: 'Base44 Workshop',
    tagLine: 'From idea to working app with Base44',
    description:
      'A group workshop on building real products with Base44: modeling your data, prompting your way to working apps, integrations and payments, and where vibe-coding ends and engineering begins.',
    category: 'Workshops',
    capacity: 12,
    price: '299.00',
    sessions: [
      { date: '+7', from: '10:00:00', to: '13:00:00' },
      { date: '+14', from: '10:00:00', to: '13:00:00' },
    ],
  },
  {
    type: 'APPOINTMENT',
    name: 'Consultancy Hour',
    tagLine: '1-on-1 help with Claude, Wix or Base44',
    description:
      'A focused one-hour session on your problem: architecture reviews, AI workflow audits, Wix Headless integrations, Base44 app rescues, or anything in between. You pick the topic, we solve it together.',
    category: 'Consulting',
    durationMinutes: 60,
    price: '150.00',
  },
];

const SEED_CONTACT_FORM = {
  name: 'Contact',
  fields: [
    { target: 'first_name', label: 'Name', identifier: 'CONTACTS_FIRST_NAME', required: true, format: 'UNKNOWN_FORMAT' },
    { target: 'email', label: 'Email', identifier: 'CONTACTS_EMAIL', required: true, format: 'EMAIL' },
    // message has no CONTACTS_* identifier -> data is captured, but it won't
    // render in the wix dashboard submission summary (platform limitation)
    { target: 'message', label: 'Message', identifier: null, required: true, format: 'UNKNOWN_FORMAT' },
  ],
};

const SEED_COLLECTIONS = [
  {
    id: 'testimonials',
    displayName: 'Testimonials',
    fields: [
      { key: 'authorName', displayName: 'Author name', type: 'TEXT' },
      { key: 'authorRole', displayName: 'Author role', type: 'TEXT' },
      { key: 'company', displayName: 'Company', type: 'TEXT' },
      { key: 'quote', displayName: 'Quote', type: 'TEXT' },
      { key: 'order', displayName: 'Order', type: 'NUMBER' },
    ],
    items: [
      {
        authorName: 'Dana K.',
        authorRole: 'Engineering Manager',
        company: 'SaaS startup',
        quote:
          'The Claude workshop paid for itself in a week. Our team went from copy-pasting snippets to shipping whole features with agentic workflows.',
        order: 1,
      },
      {
        authorName: 'Tom R.',
        authorRole: 'Founder',
        company: 'E-commerce brand',
        quote:
          'One consultancy hour untangled a Wix Headless checkout problem we had been stuck on for a month.',
        order: 2,
      },
      {
        authorName: 'Maria S.',
        authorRole: 'Product Lead',
        company: 'Agency',
        quote:
          'We prototyped our client portal in Base44 during the workshop itself. Clear, practical, zero fluff.',
        order: 3,
      },
    ],
  },
  {
    id: 'experience',
    displayName: 'Experience',
    fields: [
      { key: 'title', displayName: 'Title', type: 'TEXT' },
      { key: 'organization', displayName: 'Organization', type: 'TEXT' },
      { key: 'period', displayName: 'Period', type: 'TEXT' },
      { key: 'description', displayName: 'Description', type: 'TEXT' },
      { key: 'tags', displayName: 'Tags', type: 'ARRAY_STRING' },
      { key: 'order', displayName: 'Order', type: 'NUMBER' },
    ],
    items: [
      {
        title: 'Senior Software Engineer',
        organization: 'Acme Corp',
        period: '2021 — present',
        description:
          'Replace me in scripts/setup-backend.mjs (or later in the wix dashboard content manager): what you build, for whom, and why it matters.',
        tags: ['wix'],
        order: 1,
      },
      {
        title: 'AI Product Engineering',
        organization: 'Example Studio',
        period: '2025 — present',
        description:
          'Replace me: your AI / Claude / Base44 experience — products shipped, workflows built, teams trained.',
        tags: ['base44', 'claude'],
        order: 2,
      },
      {
        title: 'Workshops & Consulting',
        organization: 'Independent',
        period: 'ongoing',
        description:
          'Hands-on workshops and 1-on-1 consulting on Claude and agentic coding, Wix Headless, and building on Base44.',
        tags: ['claude', 'wix', 'base44'],
        order: 3,
      },
      {
        title: 'Open source & tooling',
        organization: 'GitHub',
        period: 'ongoing',
        description:
          'Replace me: notable projects, libraries, or developer tooling you maintain.',
        tags: ['claude', 'tooling'],
        order: 4,
      },
    ],
  },
];

const APPS = {
  bookings: '13d21c63-b5ec-5912-8397-c3a5ddb27a97',
  forms: '225dd912-7dea-4738-8688-4b8c6955ffc2',
};

// ---------------------------------------------------------------------------
// plumbing
// ---------------------------------------------------------------------------

const config = JSON.parse(readFileSync(join(root, 'wix.config.json'), 'utf8'));
const SITE_ID = config.siteId ?? config.projectId;
if (!SITE_ID) throw new Error('no siteId in wix.config.json — run `npm create @wix/new@latest init` first');

const TOKEN =
  process.env.WIX_TOKEN ??
  execFileSync('npx', ['-y', '@wix/cli@latest', 'token', '--site', SITE_ID], { encoding: 'utf8' }).trim();

async function wix(method, path, body, { allowStatuses = [] } = {}) {
  const res = await fetch(`https://www.wixapis.com${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${TOKEN}`,
      'wix-site-id': SITE_ID,
      'Content-Type': 'application/json',
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json = {};
  try { json = text ? JSON.parse(text) : {}; } catch { json = { raw: text }; }
  if (!res.ok && !allowStatuses.includes(res.status)) {
    throw new Error(`${method} ${path} -> ${res.status}\n${text}`);
  }
  return { status: res.status, body: json };
}

// retry once — fresh sites can fail transiently while provisioning propagates
async function wixRetry(method, path, body, opts) {
  try {
    return await wix(method, path, body, opts);
  } catch (e) {
    console.log(`  transient failure, retrying once: ${String(e.message).split('\n')[0]}`);
    await new Promise((r) => setTimeout(r, 4000));
    return wix(method, path, body, opts);
  }
}

function futureDate(spec) {
  // '+N' -> N days from today, local date string YYYY-MM-DD
  const d = new Date();
  d.setDate(d.getDate() + Number(spec.replace('+', '')));
  return d.toISOString().slice(0, 10);
}

// ---------------------------------------------------------------------------
// steps
// ---------------------------------------------------------------------------

async function installApps() {
  for (const [name, appDefId] of Object.entries(APPS)) {
    const { status } = await wixRetry('POST', '/apps-installer-service/v1/app-instance/install', {
      tenant: { tenantType: 'SITE', id: SITE_ID },
      appInstance: { appDefId, enabled: true },
    });
    console.log(`app ${name}: installed (${status})`);
  }
}

async function seedBookings() {
  // 1 · staff resource (default Business Owner ships with a fresh install)
  const staff = await wixRetry('POST', '/bookings/v1/staff-members/query', {
    query: {},
    fields: ['RESOURCE_DETAILS'],
  });
  const staffMember = staff.body.staffMembers?.[0];
  if (!staffMember?.resourceId) throw new Error(`no staff resource found: ${JSON.stringify(staff.body)}`);
  const resourceId = staffMember.resourceId; // NOT staffMember.id
  console.log(`bookings: staff resource ${resourceId} (${staffMember.name ?? 'Business Owner'})`);

  // 2 · categories (reuse existing on re-run)
  const existing = await wix('POST', '/bookings/v2/categories/query', { query: {} });
  const byName = new Map((existing.body.categories ?? []).map((c) => [c.name, c.id]));
  const categoryIds = {};
  for (const name of SEED_CATEGORIES) {
    if (byName.has(name)) {
      categoryIds[name] = byName.get(name);
    } else {
      const created = await wix('POST', '/bookings/v2/categories', { category: { name } });
      categoryIds[name] = created.body.category.id;
    }
    console.log(`bookings: category "${name}" -> ${categoryIds[name]}`);
  }

  // 3 · services — single bulk create, flat V2 payload
  const services = SEED_SERVICES.map((s) => ({
    type: s.type,
    name: s.name,
    description: s.description,
    tagLine: s.tagLine,
    defaultCapacity: s.type === 'APPOINTMENT' ? 1 : s.capacity,
    onlineBooking: { enabled: true, requireManualApproval: false, allowMultipleRequests: false },
    ...(s.type === 'APPOINTMENT'
      ? { schedule: { availabilityConstraints: { sessionDurations: [s.durationMinutes] } } }
      : {}),
    payment: {
      rateType: 'FIXED',
      fixed: { price: { value: s.price, currency: 'USD' } },
      options: { online: true, inPerson: false },
    },
    category: { id: categoryIds[s.category] },
    locations: [{ type: 'BUSINESS' }],
    ...(s.type === 'APPOINTMENT' ? { staffMemberIds: [resourceId] } : {}),
  }));

  const created = await wixRetry('POST', '/bookings/v2/bulk/services/create', {
    services,
    returnEntity: true,
  });
  const results = created.body.results ?? [];
  const failed = results.filter((r) => !r.itemMetadata?.success);
  if (failed.length) throw new Error(`service create failures: ${JSON.stringify(failed, null, 2)}`);
  const seededServices = results.map((r, i) => ({
    id: r.item.id,
    name: r.item.name,
    slug: r.item.mainSlug?.name,
    type: r.item.type,
    scheduleId: r.item.schedule?.id,
    def: SEED_SERVICES[i],
  }));
  for (const s of seededServices) console.log(`bookings: service "${s.name}" (${s.type}) -> ${s.id} slug=${s.slug}`);

  // 4 · sessions for CLASS services (calendar events V3, bulk, {event:{...}} wrappers)
  const events = seededServices
    .filter((s) => s.type === 'CLASS')
    .flatMap((s) =>
      (s.def.sessions ?? []).map((sess) => ({
        event: {
          scheduleId: s.scheduleId,
          type: 'CLASS',
          start: { localDate: `${futureDate(sess.date)}T${sess.from}` },
          end: { localDate: `${futureDate(sess.date)}T${sess.to}` },
          resources: [{ id: resourceId, permissionRole: 'WRITER' }],
          totalCapacity: s.def.capacity,
        },
      })),
    );
  if (events.length) {
    const sessions = await wixRetry('POST', '/calendar/v3/bulk/events/create', { events });
    const sFailed = (sessions.body.results ?? []).filter((r) => !r.itemMetadata?.success);
    if (sFailed.length) throw new Error(`session create failures: ${JSON.stringify(sFailed, null, 2)}`);
    console.log(`bookings: scheduled ${events.length} class sessions`);
  }

  return { categoryIds, services: seededServices.map(({ def, ...s }) => s) };
}

async function seedContactForm() {
  // 1 · clean pre-existing forms (fresh installs sometimes ship a default one)
  const list = await wixRetry('GET', '/form-schema-service/v4/forms?namespace=wix.form_app.form');
  for (const f of list.body.forms ?? []) {
    await wix('DELETE', `/form-schema-service/v4/forms/${f.id}`);
    console.log(`forms: deleted pre-existing form ${f.id} ("${f.name}")`);
  }

  // 2 · create the contact form — lowercase GUIDs, layout + submit button,
  //     CONTACTS_* identifiers, validation block on every field
  const ids = SEED_CONTACT_FORM.fields.map(() => randomUUID().toLowerCase());
  const submitId = randomUUID().toLowerCase();
  const stepId = randomUUID().toLowerCase();

  const formFields = SEED_CONTACT_FORM.fields.map((f, i) => ({
    id: ids[i],
    hidden: false,
    ...(f.identifier ? { identifier: f.identifier } : {}),
    fieldType: 'INPUT',
    inputOptions: {
      target: f.target,
      pii: true,
      required: f.required,
      inputType: 'STRING',
      readOnly: false,
      stringOptions: {
        validation: { format: f.format, enum: [] },
        componentType: f.target === 'message' ? 'TEXT_INPUT' : 'TEXT_INPUT',
        textInputOptions: { label: f.label, showLabel: true },
      },
    },
  }));
  formFields.push({
    id: submitId,
    hidden: false,
    identifier: 'SUBMIT_BUTTON',
    fieldType: 'DISPLAY',
    displayOptions: {
      displayFieldType: 'PAGE_NAVIGATION',
      pageNavigationOptions: { nextPageText: 'Next', previousPageText: 'Back', submitText: 'Send' },
    },
  });

  const created = await wixRetry('POST', '/form-schema-service/v4/forms', {
    form: {
      name: SEED_CONTACT_FORM.name,
      namespace: 'wix.form_app.form',
      formFields,
      steps: [
        {
          id: stepId,
          name: 'Page 1',
          layout: {
            large: {
              items: [...ids, submitId].map((fieldId, row) => ({ fieldId, row, column: 0, width: 12, height: 1 })),
              sections: [],
            },
          },
        },
      ],
      enabled: true,
    },
  });

  const formId = created.body.form.id;
  const targets = (created.body.form.fields ?? []).map((f) => f.target).filter(Boolean);
  console.log(`forms: created "${SEED_CONTACT_FORM.name}" -> ${formId} targets=[${targets.join(', ')}]`);

  // 3 · verify: list + dashboard summary
  const verify = await wix('GET', '/form-schema-service/v4/forms?namespace=wix.form_app.form');
  const found = (verify.body.forms ?? []).find((f) => f.id === formId);
  if (!found || !(found.steps ?? []).length) throw new Error('form did not persist with its layout');
  const summary = await wix('GET', `/form-schema-service/v4/forms/${formId}/summary`);
  const summaryFields = summary.body.formSummary?.fields ?? [];
  const contactMapped = SEED_CONTACT_FORM.fields.filter((f) => f.identifier).length;
  if (summaryFields.length < contactMapped) {
    throw new Error(`dashboard summary has ${summaryFields.length} fields, expected >= ${contactMapped}`);
  }
  console.log(
    `forms: verified (summary renders ${summaryFields.length}/${SEED_CONTACT_FORM.fields.length} fields; ` +
      `non-contact fields like "message" store data but do not show in the dashboard summary)`,
  );

  return {
    formId,
    fields: SEED_CONTACT_FORM.fields.map((f) => ({ target: f.target, label: f.label, required: f.required })),
  };
}

async function seedCms() {
  const out = {};
  for (const col of SEED_COLLECTIONS) {
    // 1 · create collection, public read (409/exists tolerated on re-runs)
    const createRes = await wixRetry(
      'POST',
      '/wix-data/v2/collections',
      {
        collection: {
          id: col.id,
          displayName: col.displayName,
          fields: col.fields,
          permissions: { insert: 'ADMIN', update: 'ADMIN', remove: 'ADMIN', read: 'ANYONE' },
        },
      },
      { allowStatuses: [409] },
    );
    const existed = createRes.status === 409;
    console.log(`cms: collection "${col.id}" ${existed ? 'already exists' : 'created'}`);

    // 2 · insert items (skip when the collection already has rows — re-run safety)
    const current = await wix('POST', '/wix-data/v2/items/query', { dataCollectionId: col.id });
    if ((current.body.dataItems ?? []).length === 0) {
      const inserted = await wixRetry('POST', '/wix-data/v2/bulk/items/insert', {
        dataCollectionId: col.id,
        dataItems: col.items.map((data) => ({ data })),
        returnEntity: true,
      });
      const failures = (inserted.body.results ?? []).filter((r) => !r.itemMetadata?.success);
      if (failures.length) throw new Error(`cms insert failures in ${col.id}: ${JSON.stringify(failures)}`);
      console.log(`cms: inserted ${col.items.length} items into "${col.id}"`);
    } else {
      console.log(`cms: "${col.id}" already has items, skipping insert`);
    }

    // 3 · verify persisted
    const check = await wix('POST', '/wix-data/v2/items/query', { dataCollectionId: col.id });
    const items = check.body.dataItems ?? [];
    if (!items.length) throw new Error(`cms verify failed: "${col.id}" is empty after insert`);
    const wanted = col.fields.map((f) => f.key);
    for (const it of items) {
      const missing = wanted.filter((k) => !(k in it.data));
      if (missing.length) throw new Error(`cms verify: item ${it.id} in "${col.id}" missing fields ${missing}`);
    }
    console.log(`cms: verified ${items.length} items in "${col.id}"`);
    out[col.id] = { collectionId: col.id, fieldKeys: wanted };
  }
  return out;
}

// ---------------------------------------------------------------------------

console.log(`setting up wix backend for site ${SITE_ID}\n`);
await installApps();
const bookings = await seedBookings();
const contactForm = await seedContactForm();
const cms = await seedCms();

const generated = {
  // structural ids the frontend binds to (everything else is queried live)
  contactForm,
  collections: cms,
  bookingsCategories: bookings.categoryIds,
};
const outPath = join(root, 'src', 'config', 'wix-backend.json');
mkdirSync(dirname(outPath), { recursive: true });
writeFileSync(outPath, JSON.stringify(generated, null, 2) + '\n');
console.log(`\nwrote ${outPath}`);
console.log('\nbackend ready. remaining manual steps (wix dashboard):');
console.log('  1. upgrade the site to premium (required to accept payments)');
console.log('  2. connect a payment provider: Settings -> Accept payments (Wix Payments, Stripe, ...)');

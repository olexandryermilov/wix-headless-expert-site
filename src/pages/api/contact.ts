// wix forms submission — the visitor token can submit directly (no elevation,
// no captcha at the default protection level). the submissions map is keyed by
// each field's seeded `target`.
import type { APIRoute } from 'astro';
import { submissions } from '@wix/forms';
import backend from '../../config/wix-backend.json';

const FORM_ID: string = backend.contactForm.formId;
const KNOWN_TARGETS = new Set(backend.contactForm.fields.map((f) => f.target));

export const POST: APIRoute = async ({ request }) => {
  let payload: Record<string, unknown>;
  try {
    payload = await request.json();
  } catch {
    return new Response(JSON.stringify({ error: 'invalid JSON' }), { status: 400 });
  }

  // only pass seeded targets through — unknown keys 400 the whole submission
  const values: Record<string, string> = {};
  for (const [key, value] of Object.entries(payload)) {
    if (KNOWN_TARGETS.has(key) && typeof value === 'string' && value.trim()) {
      values[key] = value.trim();
    }
  }

  const missing = backend.contactForm.fields.filter((f) => f.required && !values[f.target]);
  if (missing.length) {
    return new Response(
      JSON.stringify({ error: `missing required fields: ${missing.map((f) => f.label).join(', ')}` }),
      { status: 400 },
    );
  }

  try {
    const { _id } = await submissions.createSubmission({
      formId: FORM_ID,
      submissions: values,
    });
    return new Response(JSON.stringify({ ok: true, id: _id }), { status: 200 });
  } catch (e) {
    console.error('contact submission failed', e);
    return new Response(JSON.stringify({ error: 'submission failed' }), { status: 502 });
  }
};

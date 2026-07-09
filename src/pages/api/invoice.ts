// "issue an invoice": creates a real wix invoice (invoices v4) for a
// fixed-price engagement, emails it to the client, and returns the invoice
// url. the client pays it online via the site's connected payment provider
// (wix payments, stripe, ...).
//
// invoices + contacts are admin-level apis, so the calls are wrapped in
// auth.elevate() — and the route only accepts offering ids from the config
// allowlist, so a visitor can never invoice an arbitrary amount.
import type { APIRoute } from 'astro';
import { auth } from '@wix/essentials';
import { invoices } from '@wix/get-paid';
import { contacts } from '@wix/crm';
import { invoiceOfferings } from '../../config/site';

type Payload = { offeringId?: string; name?: string; email?: string; note?: string };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function findOrCreateContact(name: string, email: string): Promise<string> {
  try {
    const queryContacts = auth.elevate(contacts.queryContacts);
    const existing = await queryContacts().eq('primaryInfo.email', email).limit(1).find();
    const found = existing.items?.[0]?._id;
    if (found) return found;
  } catch (e) {
    console.error('contact lookup failed, will try create', e);
  }

  const createContact = auth.elevate(contacts.createContact);
  const [first, ...rest] = name.trim().split(/\s+/);
  try {
    const created = await createContact({
      name: { first, last: rest.join(' ') || undefined },
      emails: { items: [{ email, primary: true }] },
    });
    const id = created.contact?._id;
    if (!id) throw new Error('contact creation returned no id');
    return id;
  } catch (e: any) {
    // a contact with this email already exists — wix hands back its id
    const duplicateId = e?.details?.applicationError?.data?.duplicateContactId;
    if (duplicateId) return duplicateId;
    throw e;
  }
}

export const POST: APIRoute = async ({ request }) => {
  let payload: Payload;
  try {
    payload = await request.json();
  } catch {
    return json(400, { error: 'invalid JSON' });
  }

  const offering = invoiceOfferings.find((o) => o.id === payload.offeringId);
  const name = (payload.name ?? '').trim();
  const email = (payload.email ?? '').trim().toLowerCase();
  const note = (payload.note ?? '').trim().slice(0, 300);

  if (!offering) return json(400, { error: 'unknown offering' });
  if (name.length < 2) return json(400, { error: 'please enter your name' });
  if (!EMAIL_RE.test(email)) return json(400, { error: 'please enter a valid email' });

  try {
    const contactId = await findOrCreateContact(name, email);

    const createInvoice = auth.elevate(invoices.createInvoice);
    const invoice = await createInvoice({
      currency: offering.currency,
      issueDate: new Date(),
      dueDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
      customerInfo: { contactId },
      reference: { referenceType: 'STANDALONE' as any, standaloneReference: {} },
      lineItems: [
        {
          lineItemType: 'CUSTOM' as any,
          customItem: {
            name: offering.name,
            description: offering.description,
            quantity: 1,
            price: offering.price,
          },
        },
      ],
    } as any);

    const invoiceId = invoice._id;
    if (!invoiceId) throw new Error('invoice creation returned no id');

    // email the invoice to the client (this also publishes the draft).
    // if sending fails we still return the direct invoice url.
    let sent = false;
    let url = invoice.links?.url ?? null;
    try {
      const sendInvoice = auth.elevate(invoices.sendInvoice);
      const sendResult = await sendInvoice(invoiceId, note ? { messageContent: note } : undefined);
      url = sendResult.invoice?.links?.url ?? url;
      sent = true;
    } catch (e) {
      console.error('invoice send failed (returning direct url anyway)', e);
      try {
        const getInvoice = auth.elevate(invoices.getInvoice);
        const fresh = await getInvoice(invoiceId);
        url = fresh.links?.url ?? url;
      } catch {
        /* keep whatever url we have */
      }
    }

    if (!url) throw new Error('no invoice url available');
    return json(200, { ok: true, url, sent, invoiceNumber: invoice.numbering?.displayNumber ?? null });
  } catch (e: any) {
    const code: string =
      e?.details?.applicationError?.code ?? e?.details?.applicationError?.description ?? e?.message ?? '';
    console.error('invoice creation failed', code, e);
    if (code.includes('MISSING_ACCEPT_PAYMENTS') || code.includes('UNPUBLISHED_SITE') || code.includes('PREMIUM')) {
      return json(503, {
        error:
          'Online payments are not enabled on this site yet (the owner needs to connect a payment provider in the Wix dashboard). Please use the contact form instead.',
      });
    }
    return json(502, { error: 'Could not create the invoice right now. Please try again or use the contact form.' });
  }
};

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

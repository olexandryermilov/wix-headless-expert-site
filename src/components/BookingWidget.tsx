// the createBooking -> ecom Cart V2 -> hosted-checkout flow, per the wix
// headless bookings contract. runs client-only (availability is timezone- and
// session-specific), authenticated by the @wix/astro visitor client.
import { useEffect, useMemo, useState } from 'react';
import { availabilityTimeSlots, eventTimeSlots, bookings } from '@wix/bookings';
import { createCart, calculateCart } from '@wix/auto_sdk_ecom_cart-v-2';
import { redirects } from '@wix/redirects';
import { forms } from '@wix/forms';

const BOOKINGS_APP_ID = '13d21c63-b5ec-5912-8397-c3a5ddb27a97';
const STAFF_MEMBER_RESOURCE_TYPE_ID = '1cd44cf8-756f-41c3-bd90-3e2ffcaf1155';

type Slot = {
  localStartDate?: string | null;
  localEndDate?: string | null;
  scheduleId?: string | null;
  eventId?: string | null;
};

type FormField = { target: string; label: string; type: string; required?: boolean };

const FALLBACK_FIELDS: FormField[] = [
  { target: 'first_name', label: 'First Name', type: 'STRING', required: true },
  { target: 'last_name', label: 'Last Name', type: 'STRING', required: true },
  { target: 'email', label: 'Email', type: 'EMAIL', required: true },
];

function toLocalString(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

function dayLabel(local: string): string {
  const d = new Date(local);
  return d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
}

function timeLabel(local: string): string {
  return new Date(local).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
}

export default function BookingWidget(props: {
  serviceId: string;
  serviceType: 'APPOINTMENT' | 'CLASS';
  formId: string | null;
  paymentOptions: { online: boolean; inPerson: boolean };
}) {
  const { serviceId, serviceType, formId, paymentOptions } = props;
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

  const [slots, setSlots] = useState<Slot[] | null>(null);
  const [slotsError, setSlotsError] = useState(false);
  const [selected, setSelected] = useState<Slot | null>(null);
  const [fields, setFields] = useState<FormField[]>(FALLBACK_FIELDS);
  const [values, setValues] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const from = toLocalString(new Date());
        const toDate = new Date();
        toDate.setDate(toDate.getDate() + 28);
        const to = toLocalString(toDate);

        let result: Slot[] = [];
        if (serviceType === 'APPOINTMENT') {
          const { timeSlots } = await availabilityTimeSlots.listAvailabilityTimeSlots({
            serviceId,
            fromLocalDate: from,
            toLocalDate: to,
            timeZone,
            bookable: true,
            cursorPaging: { limit: 100 },
          });
          result = (timeSlots ?? []).map((t: any) => ({
            localStartDate: t.localStartDate,
            localEndDate: t.localEndDate,
            scheduleId: t.scheduleId,
          }));
        } else {
          const { timeSlots } = await eventTimeSlots.listEventTimeSlots({
            serviceIds: [serviceId],
            fromLocalDate: from,
            toLocalDate: to,
            timeZone,
            includeNonBookable: false,
          });
          result = (timeSlots ?? []).map((t: any) => ({
            localStartDate: t.localStartDate,
            localEndDate: t.localEndDate,
            eventId: t.eventInfo?.eventId,
          }));
        }
        if (!cancelled) setSlots(result);
      } catch (e) {
        console.error('failed to load availability', e);
        if (!cancelled) {
          setSlots([]);
          setSlotsError(true);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [serviceId, serviceType, timeZone]);

  useEffect(() => {
    if (!formId) return;
    let cancelled = false;
    (async () => {
      try {
        const { formSummary } = await forms.getFormSummary(formId);
        const parsed: FormField[] = (formSummary?.fields ?? [])
          .filter((f: any) => !f.deleted)
          .filter((f: any) => f.target && f.type && ['STRING', 'EMAIL', 'PHONE', 'NUMBER', 'URL'].includes(f.type))
          .map((f: any) => ({ target: f.target, label: f.label ?? f.target, type: f.type, required: f.required }));
        // render the contact-basics fallback whenever the parsed list is empty
        if (!cancelled && parsed.length) setFields(parsed);
      } catch (e) {
        console.error('failed to load booking form schema, using fallback fields', e);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [formId]);

  const slotsByDay = useMemo(() => {
    const map = new Map<string, Slot[]>();
    for (const s of slots ?? []) {
      if (!s.localStartDate) continue;
      const day = s.localStartDate.slice(0, 10);
      map.set(day, [...(map.get(day) ?? []), s]);
    }
    return [...map.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [slots]);

  async function book(e: React.FormEvent) {
    e.preventDefault();
    if (!selected) return;
    setBusy(true);
    setError(null);
    try {
      // derive the payment option from the service — never hardcode ONLINE
      const selectedPaymentOption =
        paymentOptions.online ? 'ONLINE' : paymentOptions.inPerson ? 'OFFLINE' : 'ONLINE';

      const created = await bookings.createBooking(
        {
          selectedPaymentOption: selectedPaymentOption as any,
          totalParticipants: 1,
          bookedEntity: {
            slot: {
              serviceId,
              scheduleId: serviceType === 'APPOINTMENT' ? selected.scheduleId ?? undefined : undefined,
              eventId: serviceType === 'CLASS' ? selected.eventId ?? undefined : undefined,
              startDate: selected.localStartDate ?? undefined,
              endDate: selected.localEndDate ?? undefined,
              timezone: timeZone,
              ...(serviceType === 'APPOINTMENT'
                ? {
                    resourceSelections: [
                      { resourceTypeId: STAFF_MEMBER_RESOURCE_TYPE_ID, selectionMethod: 'ANY_RESOURCE' as any },
                    ],
                  }
                : {}),
              location: { locationType: 'OWNER_BUSINESS' as any },
            },
          },
        } as any,
        { formSubmission: values } as any,
      );

      const bookingId = created.booking?._id;
      if (!bookingId) throw new Error('booking was not created');

      // one-shot token so the confirmation page can read the booking anonymously
      let confirmationToken = '';
      try {
        const { token } = await bookings.getAnonymousActionToken(bookingId);
        confirmationToken = token ?? '';
      } catch (err) {
        console.error('failed to mint confirmation token', err);
      }
      const postFlowUrl = `${window.location.origin}/booking-confirmation?bookingId=${encodeURIComponent(bookingId)}&token=${encodeURIComponent(confirmationToken)}`;

      // the ecom cart holds the seat
      const cart = await createCart({
        catalogItems: [
          { quantity: 1, catalogReference: { catalogItemId: bookingId, appId: BOOKINGS_APP_ID } },
        ],
        cart: { source: { channelType: 'WEB' as any } },
      });
      if (!cart._id) throw new Error('cart creation failed');
      const cartId = cart._id;

      const { summary } = await calculateCart(cartId);
      const total = Number(summary?.priceSummary?.total?.amount ?? '0');
      const checkoutRequired = total > 0 && selectedPaymentOption === 'ONLINE';

      if (checkoutRequired) {
        const { redirectSession } = await redirects.createRedirectSession({
          ecomCheckout: { checkoutId: cartId },
          callbacks: { postFlowUrl },
        });
        if (!redirectSession?.fullUrl) throw new Error('failed to create checkout session');
        window.location.href = redirectSession.fullUrl;
      } else {
        const { placeOrder } = await import('@wix/auto_sdk_ecom_cart-v-2');
        await placeOrder(cartId);
        window.location.href = `${postFlowUrl}&placed=1`;
      }
    } catch (err: any) {
      console.error('booking failed', err);
      const detail: string = err?.details?.applicationError?.code ?? err?.message ?? '';
      setError(
        detail.includes('INSUFFICIENT_INVENTORY') || detail.includes('SESSION_CAPACITY')
          ? 'That time was just taken — please pick another slot.'
          : 'Booking failed. Please try another slot, or contact me directly.',
      );
      setBusy(false);
    }
  }

  if (slots === null) {
    return <p style={{ color: 'var(--text-muted)' }}>Loading available times…</p>;
  }

  if (slotsError || slots.length === 0) {
    return (
      <p style={{ color: 'var(--text-muted)' }}>
        {slotsError
          ? 'Could not load available times right now — please refresh, or '
          : 'No upcoming times are open right now — '}
        <a href="/contact">contact me</a> and we will find a slot.
      </p>
    );
  }

  return (
    <form onSubmit={book}>
      <div style={{ display: 'grid', gap: '1rem' }}>
        {slotsByDay.map(([day, daySlots]) => (
          <div key={day}>
            <div style={{ fontWeight: 600, marginBottom: '0.5rem' }}>{dayLabel(day + 'T00:00:00')}</div>
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              {daySlots.map((s) => {
                const on = selected === s;
                return (
                  <button
                    type="button"
                    key={`${s.localStartDate}-${s.scheduleId ?? s.eventId}`}
                    onClick={() => setSelected(s)}
                    style={{
                      padding: '0.4rem 0.9rem',
                      borderRadius: 8,
                      border: `1px solid ${on ? 'var(--text)' : 'var(--border)'}`,
                      background: on ? 'var(--text)' : 'var(--bg-raised)',
                      color: on ? 'var(--bg)' : 'var(--text)',
                      cursor: 'pointer',
                      fontSize: '0.95rem',
                    }}
                  >
                    {s.localStartDate ? timeLabel(s.localStartDate) : ''}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {selected && (
        <div style={{ marginTop: '1.5rem' }}>
          {fields.map((f) => (
            <div className="field" key={f.target}>
              <label htmlFor={`bw-${f.target}`}>
                {f.label}
                {f.required ? ' *' : ''}
              </label>
              <input
                id={`bw-${f.target}`}
                name={f.target}
                type={f.type === 'EMAIL' ? 'email' : f.type === 'PHONE' ? 'tel' : f.type === 'NUMBER' ? 'number' : 'text'}
                required={f.required !== false && ['first_name', 'last_name', 'email'].includes(f.target)}
                value={values[f.target] ?? ''}
                onChange={(e) => setValues((v) => ({ ...v, [f.target]: e.target.value }))}
              />
            </div>
          ))}

          {error && <p className="notice err">{error}</p>}

          <button className="btn" type="submit" disabled={busy}>
            {busy ? 'Booking…' : 'Book & pay'}
          </button>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginTop: '0.75rem' }}>
            Payment is completed on a secure Wix checkout page.
          </p>
        </div>
      )}
    </form>
  );
}

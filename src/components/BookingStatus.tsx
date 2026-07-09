// reads the real booking status back with the one-shot anonymous token minted
// at booking time. never assumes success: returning from the hosted checkout
// also happens when the buyer abandons it.
import { useEffect, useState } from 'react';
import { bookings } from '@wix/bookings';

type State =
  | { phase: 'loading' }
  | { phase: 'noinfo' }
  | { phase: 'done'; status: string; start?: string; placed: boolean };

export default function BookingStatus() {
  const [state, setState] = useState<State>({ phase: 'loading' });

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const token = params.get('token');
    const placed = params.get('placed') === '1';
    if (!token) {
      setState({ phase: 'noinfo' });
      return;
    }
    (async () => {
      try {
        const { booking } = await bookings.bookingsGetBookingAnonymously(token);
        setState({
          phase: 'done',
          status: booking?.status ?? 'UNKNOWN',
          start: booking?.bookedEntity?.slot?.startDate ?? undefined,
          placed,
        });
      } catch (e) {
        console.error('failed to read booking', e);
        setState({ phase: 'noinfo' });
      }
    })();
  }, []);

  if (state.phase === 'loading') {
    return <p style={{ color: 'var(--text-muted)' }}>Checking your booking…</p>;
  }

  if (state.phase === 'noinfo') {
    return (
      <div className="notice">
        We could not verify this booking automatically. If you completed payment you will receive a
        confirmation email shortly; otherwise your spot is not reserved yet.
      </div>
    );
  }

  const when = state.start
    ? new Date(state.start).toLocaleString(undefined, {
        weekday: 'long',
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : null;

  const confirmed = state.status === 'CONFIRMED' || state.status === 'PENDING' || state.placed;

  return confirmed ? (
    <div className="notice ok">
      <strong>You're booked!</strong>
      {when && <div>See you on {when}.</div>}
      <div>A confirmation email is on its way.</div>
    </div>
  ) : (
    <div className="notice">
      <strong>Your booking is not confirmed yet.</strong>
      <div>
        {when ? `The slot on ${when} is held, but payment has not been completed.` : 'Payment has not been completed.'}
        {' '}If you closed the checkout, just pick the slot again to retry.
      </div>
    </div>
  );
}

import { services } from '@wix/bookings';

export const BOOKINGS_APP_ID = '13d21c63-b5ec-5912-8397-c3a5ddb27a97';
export const STAFF_MEMBER_RESOURCE_TYPE_ID = '1cd44cf8-756f-41c3-bd90-3e2ffcaf1155';

export type WixService = NonNullable<
  Awaited<ReturnType<ReturnType<typeof services.queryServices>['find']>>['items']
>[number];

const QUERY_OPTIONS = { conditionalFields: ['STAFF_MEMBER_DETAILS' as any] };

export async function listServices(): Promise<WixService[]> {
  const { items } = await services
    .queryServices(QUERY_OPTIONS)
    .eq('appId', BOOKINGS_APP_ID)
    .limit(100)
    .find();
  return (items ?? []).filter((s) => !s.hidden);
}

export async function getServiceBySlug(slug: string): Promise<WixService | null> {
  const { items } = await services
    .queryServices(QUERY_OPTIONS)
    .eq('mainSlug.name', slug)
    .eq('appId', BOOKINGS_APP_ID)
    .limit(1)
    .find();
  return items?.[0] ?? null;
}

export function serviceSlug(s: WixService): string {
  return s.mainSlug?.name ?? s.supportedSlugs?.[0]?.name ?? '';
}

export function serviceDuration(s: WixService): number | null {
  return s.schedule?.availabilityConstraints?.sessionDurations?.[0] ?? null;
}

export function servicePrice(s: WixService): { value?: string | null; currency?: string | null } {
  return {
    value: s.payment?.fixed?.price?.value,
    currency: s.payment?.fixed?.price?.currency,
  };
}

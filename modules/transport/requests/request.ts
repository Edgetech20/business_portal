/** What someone sent from the website. `at` is an ISO time. */
type Sent = { id: number; at: string; name: string; phone: string; closed: boolean };
/** A load to carry. `trip` is the booking made from it, or 0. */
export type OrderRequest = Sent & { from: string; to: string; material: string; tonnes: number; tyres: number; trip: number };
/** Lorries to book. `numbers` are joined with commas, and `transporterId` is who it became, or 0. */
export type LorryOffer = Sent & { lorries: number; numbers: string; town: string; transporterId: number };

export const requestRef = (id: number) => `OR-${String(id).padStart(4, "0")}`;
export const offerRef = (id: number) => `LO-${String(id).padStart(4, "0")}`;
/** What it became. Deleting that makes this new again. */
export const madeOf = (one: OrderRequest | LorryOffer) => ("trip" in one ? one.trip : one.transporterId);
export const isNew = (one: OrderRequest | LorryOffer) => !madeOf(one) && !one.closed;

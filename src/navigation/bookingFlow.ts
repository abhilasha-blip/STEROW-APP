/**
 * Book a Service runs full screen: no bottom tabs and no drawer swipe while any of its screens is focused
 * (the four steps, Congratulations, and "Add another vehicle" opened from step 1). Computed from the
 * navigation state tree (useNavigationState), so it can't get out of sync, and the tabs come back as soon
 * as the user is elsewhere.
 */

/** Home stack routes that belong to the flow. */
export const BOOKING_FLOW_ROUTES: readonly string[] = ['BookService', 'BookingSuccess'];

type RouteLike = {
  name: string;
  params?: object;
  state?: { index?: number; routes: readonly RouteLike[] } | Readonly<{ index?: number; routes: readonly RouteLike[] }>;
};

/** The focused child of a navigator route: its nested state, or the `{ screen, params }` it was opened with. */
function focusedChild(route: RouteLike): RouteLike | undefined {
  const state = route.state;
  if (state?.routes?.length) {
    return state.routes[state.index ?? state.routes.length - 1];
  }
  const p = route.params as { screen?: unknown; params?: object } | undefined;
  return typeof p?.screen === 'string' ? { name: p.screen, params: p.params } : undefined;
}

function isFlowRoute(route: RouteLike): boolean {
  if (BOOKING_FLOW_ROUTES.includes(route.name)) {
    return true;
  }
  // "Add another vehicle" from step 1 sits on top of the flow.
  return route.name === 'AddVehicle' && (route.params as { selectForBooking?: boolean } | undefined)?.selectForBooking === true;
}

/** Whether the focused screen under `route` (any depth: Tabs → HomeTab → Home stack) is in the flow. */
export function isInBookingFlow(route: RouteLike): boolean {
  for (let r: RouteLike | undefined = route; r; r = focusedChild(r)) {
    if (isFlowRoute(r)) {
      return true;
    }
  }
  return false;
}

/** Full-screen detail routes (docs/design/booking-details: no bottom tabs) in either tab's stack. */
export const FULL_SCREEN_DETAIL_ROUTES: readonly string[] = ['BookingDetails'];

/** Whether the focused screen under `route` (any depth) is a full-screen detail (Booking Details). */
export function isOnFullScreenDetail(route: RouteLike): boolean {
  for (let r: RouteLike | undefined = route; r; r = focusedChild(r)) {
    if (FULL_SCREEN_DETAIL_ROUTES.includes(r.name)) {
      return true;
    }
  }
  return false;
}

/** The leave-confirm must not stop the flow handing over to Congratulations after a successful submit. */
export function isFinishingBooking(action: { type: string; payload?: object }): boolean {
  const routes = (action.payload as { routes?: { name?: string }[] } | undefined)?.routes;
  return action.type === 'RESET' && !!routes?.some(r => r.name === 'BookingSuccess');
}

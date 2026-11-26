import { ENDPOINTS } from '@/api/endpoints';
import { unwrap } from '@/api/rest';
import { parseOrThrow } from '@/api/schemas/auth.schemas';
import { BranchScheduleResponse } from '@/api/schemas/booking';
import { getSupabase } from '@/api/supabase';
import { holidayDate, type BranchSchedule } from '@/utils/booking/slots';

export { generateSlotDays, type Slot, type SlotDay } from '@/utils/booking/slots';

const { RPC } = ENDPOINTS.SUPABASE;

/** `booking_branch_schedule(_branch)`: weekly hours + holidays; the slots are cut on the device. */
export const slotService = {
  async schedule(branchId: string): Promise<BranchSchedule> {
    const res = unwrap(await getSupabase().rpc(RPC.BOOKING_BRANCH_SCHEDULE, { _branch: branchId }));
    const raw = parseOrThrow(BranchScheduleResponse, res.data ?? {}, RPC.BOOKING_BRANCH_SCHEDULE);
    return {
      hours: raw.hours.map(h => ({ dayOfWeek: h.day_of_week, from: h.from_time.slice(0, 5), to: h.to_time.slice(0, 5) })),
      holidays: raw.holidays.map(holidayDate).filter((d): d is string => !!d),
    };
  },
};

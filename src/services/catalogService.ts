import { z } from 'zod';
import { ENDPOINTS } from '@/api/endpoints';
import { unwrap } from '@/api/rest';
import { parseOrThrow } from '@/api/schemas/auth.schemas';
import { CentreRow, PackageRow, ServiceRow } from '@/api/schemas/booking';
import { getSupabase } from '@/api/supabase';
import type { BookingCentre, CatalogPackage, CatalogService } from './bookingTypes';

const { RPC } = ENDPOINTS.SUPABASE;

/** Book a Service catalogues: one RPC each, `{}` body, everything filtered / sorted on the device (as the web). */
export const catalogService = {
  async packages(): Promise<CatalogPackage[]> {
    const res = unwrap(await getSupabase().rpc(RPC.BOOKING_PACKAGE_CATALOG, {}));
    return parseOrThrow(z.array(PackageRow), res.data ?? [], RPC.BOOKING_PACKAGE_CATALOG).map(r => ({
      id: r.id,
      name: r.name,
      description: r.description,
      price: r.price,
      discountedPrice: r.discounted_price,
      serviceNames: r.service_names,
    }));
  },

  async services(): Promise<CatalogService[]> {
    const res = unwrap(await getSupabase().rpc(RPC.BOOKING_SERVICE_CATALOG, {}));
    return parseOrThrow(z.array(ServiceRow), res.data ?? [], RPC.BOOKING_SERVICE_CATALOG).map(r => ({
      id: r.id,
      name: r.name,
      description: r.description,
      price: r.price,
      discountedPrice: r.discounted_price,
      categoryId: r.category_id,
      categoryName: r.category_name,
    }));
  },

  async centres(): Promise<BookingCentre[]> {
    const res = unwrap(await getSupabase().rpc(RPC.BOOKING_CENTERS, {}));
    return parseOrThrow(z.array(CentreRow), res.data ?? [], RPC.BOOKING_CENTERS).map(r => ({
      branchId: r.branch_id,
      vendorId: r.vendor_id,
      vendorName: r.vname,
      branchName: r.branch_name,
      brandNames: r.brand_names,
      multibrand: r.multibrand,
      address: r.address,
      city: r.city,
      state: r.state,
      pinCode: r.pin_code,
      mainBranch: r.main_branch,
      latitude: r.latitude,
      longitude: r.longitude,
      phone: r.phone,
    }));
  },
};

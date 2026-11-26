/** What the web charges for an item: the discounted price when there is one. */
export const effectivePrice = (item: { price: number; discountedPrice: number | null }) => item.discountedPrice ?? item.price;

/** Total of the selected items (packages or custom services). */
export const totalPrice = (items: readonly { price: number; discountedPrice: number | null }[]) =>
  items.reduce((sum, i) => sum + effectivePrice(i), 0);

/** "₹2,799" (en-IN grouping: 1,00,000). */
export function formatRupees(amount: number): string {
  const [int, dec] = String(Math.round(amount * 100) / 100).split('.');
  const last3 = int.slice(-3);
  const rest = int.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  return `₹${rest ? `${rest},${last3}` : last3}${dec ? `.${dec.padEnd(2, '0')}` : ''}`;
}

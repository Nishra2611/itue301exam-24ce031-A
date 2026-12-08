// charge = 50 + 20 x weightKg, x1.5 for express, rounded to the nearest rupee
export function calculateCharge(weightKg, serviceType) {
  const base = 50 + 20 * weightKg;
  return Math.round(serviceType === 'express' ? base * 1.5 : base);
}
export const MIN_KG = 0.1;
export const MAX_KG = 30;
export const rupees = (n) => `₹${Number(n).toLocaleString('en-IN')}`;

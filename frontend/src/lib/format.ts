/**
 * Utility functions for currency and date formatting in AV-Hostel.
 * Minor units (paise/cents) integer conversion per SRS §9.
 */

export function formatMinorUnitsToInr(minorUnits: number | undefined | null): string {
  if (minorUnits === undefined || minorUnits === null || isNaN(minorUnits)) {
    return '₹0';
  }
  const rupees = minorUnits / 100;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(rupees);
}

export function inrToMinorUnits(rupees: number | string): number {
  const parsed = typeof rupees === 'string' ? parseFloat(rupees) : rupees;
  if (isNaN(parsed) || parsed < 0) return 0;
  return Math.round(parsed * 100);
}

export function formatDate(dateInput: string | Date | undefined | null): string {
  if (!dateInput) return '—';
  try {
    const d = new Date(dateInput);
    if (isNaN(d.getTime())) return '—';
    return d.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return '—';
  }
}

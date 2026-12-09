type PriceBadgeValue = 'Fair' | 'Good deal' | 'Overpriced' | null | undefined;

const badgeStyles: Record<
  Exclude<PriceBadgeValue, null | undefined>,
  string
> = {
  Fair: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  'Good deal': 'border-blue-200 bg-blue-50 text-blue-700',
  Overpriced: 'border-red-200 bg-red-50 text-red-700',
};

export default function PriceBadge({ badge }: { badge: PriceBadgeValue }) {
  if (!badge) return null;

  return (
    <span
      className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-semibold ${badgeStyles[badge]}`}
      title="Model comparison uses synthetic placeholder rental data."
      aria-label={`Rent comparison: ${badge}. Based on synthetic placeholder rental data.`}
    >
      {badge}
    </span>
  );
}

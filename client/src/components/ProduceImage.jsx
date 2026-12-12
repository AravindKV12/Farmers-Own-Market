import { useState } from 'react';
import { Sprout, Apple, Wheat, Milk } from 'lucide-react';

const CATEGORY_THEMES = {
  Vegetables: { bg: 'bg-[#E8F5E9]', text: 'text-[#2D6A4F]', Icon: Sprout },
  Fruits: { bg: 'bg-[#FEF3C7]', text: 'text-[#B45309]', Icon: Apple },
  Grains: { bg: 'bg-[#F3ECE0]', text: 'text-[#8C5A2B]', Icon: Wheat },
  Dairy: { bg: 'bg-[#EFF6FF]', text: 'text-[#1D4ED8]', Icon: Milk },
};

export default function ProduceImage({ src, alt, category, className = 'w-full h-48 object-cover' }) {
  const [hasError, setHasError] = useState(false);
  const theme = CATEGORY_THEMES[category] || CATEGORY_THEMES.Vegetables;
  const { Icon } = theme;

  if (!src || hasError) {
    return (
      <div
        className={`${className} ${theme.bg} ${theme.text} flex flex-col items-center justify-center gap-2 select-none`}
      >
        <Icon className="w-10 h-10 opacity-80" />
        <span className="text-xs font-medium opacity-75">{category || 'Fresh Produce'}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      onError={() => setHasError(true)}
      className={className}
    />
  );
}

'use client';

import { Star } from 'lucide-react';
import { useState } from 'react';
import { cn } from '@/lib/utils';

export function StarRating({
  value,
  onChange,
  readOnly,
  size = 'md',
}: {
  value: number;
  onChange?: (stars: number) => void;
  readOnly?: boolean;
  size?: 'sm' | 'md';
}) {
  const [hovered, setHovered] = useState<number | null>(null);
  const dim = size === 'sm' ? 'h-4 w-4' : 'h-6 w-6';
  const display = hovered ?? value;

  return (
    <div className="flex items-center gap-0.5" onMouseLeave={() => setHovered(null)}>
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type="button"
          disabled={readOnly}
          onClick={() => onChange?.(star)}
          onMouseEnter={() => !readOnly && setHovered(star)}
          className={cn(!readOnly && 'cursor-pointer', readOnly && 'cursor-default')}
          aria-label={`${star} sao`}
        >
          <Star
            className={cn(dim, star <= display ? 'fill-amber-400 text-amber-400' : 'text-line')}
          />
        </button>
      ))}
    </div>
  );
}

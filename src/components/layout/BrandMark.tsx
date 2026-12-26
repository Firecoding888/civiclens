import { cn } from '@/lib/utils';

export interface BrandMarkProps {
  className?: string;
  tone?: 'light' | 'dark';
}

export function BrandMark({ className, tone = 'light' }: BrandMarkProps) {
  const isDark = tone === 'dark';

  return (
    <span className={cn('inline-flex items-center gap-2 shrink-0', className)}>
      <svg
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="size-6 shrink-0"
      >
        <path
          d="M12 2C7.58172 2 4 5.58172 4 10C4 15.25 12 22 12 22C12 22 20 15.25 20 10C20 5.58172 16.4183 2 12 2Z"
          fill={isDark ? '#1E3A5F' : '#EAF7F2'}
          stroke={isDark ? '#EAF7F2' : '#1D4ED8'}
          strokeWidth="1.75"
        />
        <path d="M12 6A4 4 0 0 0 8 10H12V6Z" fill={isDark ? '#93C5FD' : '#1D4ED8'} />
        <path d="M12 14A4 4 0 0 0 16 10H12V14Z" fill={isDark ? '#6EE7B7' : '#115E48'} />
        <circle cx="12" cy="10" r="1.75" fill="#FFFFFF" />
      </svg>
      <span
        className={cn(
          'font-display text-[24px] leading-none font-semibold tracking-tight',
          isDark ? 'text-card' : 'text-foreground',
        )}
      >
        CivicLens
      </span>
    </span>
  );
}

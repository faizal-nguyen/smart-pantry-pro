import * as React from 'react';
import { CalendarDays } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

type DateInputProps = Omit<React.ComponentProps<'input'>, 'type'>;

/**
 * A date field that reads as one: on an iPhone, a bare `type="date"` shows its value centred, with
 * nothing to say it opens a calendar (phone tests, 4 December 2026). On a touch screen the value is
 * aligned like the other fields and a calendar is drawn at the right, the browser's own button made
 * invisible over the whole field; with a mouse, and in Firefox, the browser's field is kept (index.css).
 */
const DateInput = React.forwardRef<HTMLInputElement, DateInputProps>(({ className, ...props }, ref) => (
  <span className="relative block">
    <Input ref={ref} type="date" className={cn('kitchen-date-input', className)} {...props} />
    <CalendarDays aria-hidden="true" className="kitchen-date-input-icon pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
  </span>
));
DateInput.displayName = 'DateInput';

export { DateInput };

import { DatePickerDialog, Host, TimePickerDialog } from '@expo/ui/jetpack-compose';

import type { DateDialogProps } from './date-dialog';
import { TextTheme } from '../../modules/tip-anchor';

/**
 * The Material 3 date or time dialog, open while mounted, in the app's font.
 * @use Android's date and time picking, behind a button or a menu item that shows the value.
 * @not iOS and the web, which pick in place (`DateRow`).
 * @limit One value at a time: a date with a time is two dialogs, one after the other. The clock cannot hide times before a minimum.
 */
export function DateDialog({ value, mode, minimumDate, onPick, onDismiss }: DateDialogProps) {
  return (
    <Host>
      <TextTheme>
        {mode === 'time' ? (
          <TimePickerDialog initialDate={value.toISOString()} is24Hour onDateSelected={onPick} onDismissRequest={onDismiss} />
        ) : (
          <DatePickerDialog
            // Material counts in UTC days: the local day goes in as one and comes back as a local day, its time kept.
            initialDate={new Date(Date.UTC(value.getFullYear(), value.getMonth(), value.getDate())).toISOString()}
            selectableDates={minimumDate && { start: minimumDate }}
            onDateSelected={(day) => {
              const picked = new Date(value);
              picked.setFullYear(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate());
              onPick(picked);
            }}
            onDismissRequest={onDismiss}
          />
        )}
      </TextTheme>
    </Host>
  );
}

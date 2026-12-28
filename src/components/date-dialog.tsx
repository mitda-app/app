/** The system's date or time dialog. Android only (date-dialog.android.tsx): iOS and the web pick in place. */
export type DateDialogProps = { value: Date; mode: 'date' | 'time'; /** Date only: nothing before this day can be picked. */ minimumDate?: Date; onPick: (value: Date) => void; onDismiss: () => void };

export function DateDialog(_props: DateDialogProps) {
  return null;
}

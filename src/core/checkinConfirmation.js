export function confirmationMessage(checkinCount, flagCount) {
  if (checkinCount === 1) return 'This is your starting point. Check in again before your next infusion to see what changes.';
  if (flagCount) return 'Some things have changed since your first check-in. Your results show what.';
  return 'Things look about the same as at your first check-in.';
}

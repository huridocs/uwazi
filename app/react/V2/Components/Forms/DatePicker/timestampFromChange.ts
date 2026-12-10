const timestampFromChange = (event: Event): number | null => {
  if (!(event instanceof CustomEvent)) return null;
  const { detail } = event;
  if (typeof detail !== 'object' || detail === null || !('date' in detail)) return null;
  const { date } = detail;
  return date instanceof Date ? date.getTime() : null;
};

export { timestampFromChange };

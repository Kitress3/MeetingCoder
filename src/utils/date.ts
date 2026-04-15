export const formatDateTime = (value: string): string => {
  return new Intl.DateTimeFormat('en-US', {
    dateStyle: 'medium',
    timeStyle: 'short'
  }).format(new Date(value));
};

export const buildSessionTitle = (value: string): string => {
  return `Meeting ${formatDateTime(value)}`;
};

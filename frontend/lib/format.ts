// "2 days left" / "Due today" / "3 days overdue". Dates are YYYY-MM-DD from the API.
export function dueText(due: string | null) {
  if (!due) return "No due date";
  const today = new Date();
  const days = Math.round((Date.parse(due) - Date.UTC(today.getFullYear(), today.getMonth(), today.getDate())) / 864e5);
  if (days === 0) return "Due today";
  const n = Math.abs(days);
  return `${n} day${n === 1 ? "" : "s"} ${days > 0 ? "left" : "overdue"}`;
}

export const ago = (iso: string) => {
  const m = Math.round((Date.now() - Date.parse(iso)) / 6e4);
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  if (m < 1440) return `${Math.round(m / 60)} hours ago`;
  return `${Math.round(m / 1440)} days ago`;
};

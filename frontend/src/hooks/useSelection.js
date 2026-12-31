import { useCallback, useState } from "react";

// Remembers which rows are ticked (by id) for bulk actions such as "Assign to" (Module 5)
export default function useSelection() {
  const [ids, setIds] = useState([]);

  const toggle = useCallback((id) => setIds((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id])), []);
  // tick or untick every row on the current page
  const setMany = useCallback((pageIds, on) => setIds((cur) => (on ? [...new Set([...cur, ...pageIds])] : cur.filter((x) => !pageIds.includes(x)))), []);
  const clear = useCallback(() => setIds([]), []);

  return { ids, isSelected: (id) => ids.includes(id), toggle, setMany, clear };
}

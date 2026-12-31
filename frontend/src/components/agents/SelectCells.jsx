// Checkbox cells for list tables (bulk "Assign to"). The <label> gives a 44px tap area.

export function SelectAllHeader({ pageIds, selection }) {
  const allOn = pageIds.length > 0 && pageIds.every((id) => selection.isSelected(id));
  return (
    <th scope="col" className="w-12 border-b border-line-soft px-2 py-1">
      <label className="flex size-11 cursor-pointer items-center justify-center">
        <input
          type="checkbox"
          className="size-[18px] accent-primary"
          checked={allOn}
          onChange={() => selection.setMany(pageIds, !allOn)}
          aria-label="Select all on this page"
        />
      </label>
    </th>
  );
}

export function SelectCell({ id, label, selection }) {
  return (
    <td className="px-2 py-1">
      <label className="flex size-11 cursor-pointer items-center justify-center">
        <input type="checkbox" className="size-[18px] accent-primary" checked={selection.isSelected(id)} onChange={() => selection.toggle(id)} aria-label={`Select ${label}`} />
      </label>
    </td>
  );
}

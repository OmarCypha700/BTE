// Staff edit specifications as rows; the API stores {group: {label: value}}.

export function specsToRows(specifications) {
  return Object.entries(specifications ?? {}).flatMap(([group, rows]) =>
    Object.entries(rows).map(([label, value]) => ({ group, label, value })),
  );
}

export function rowsToSpecs(rows) {
  const specifications = {};
  for (const [index, row] of rows.entries()) {
    const [group, label, value] = [row.group, row.label, row.value].map((part) => part.trim());
    // A new row starts with the group above it filled in, so that alone is blank.
    if (!label && !value) continue;
    if (!group || !label || !value) {
      throw new Error(`Specification ${index + 1} needs a group, a label and a value.`);
    }
    if (!Object.hasOwn(specifications, group)) specifications[group] = {};
    if (Object.hasOwn(specifications[group], label)) {
      throw new Error(`Specification ${index + 1} repeats "${label}" in "${group}".`);
    }
    specifications[group][label] = value;
  }
  return specifications;
}

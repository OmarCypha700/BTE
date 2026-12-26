// Staff type specifications as "Group | Label | Value" lines.

export function formatSpecs(specifications) {
  return Object.entries(specifications ?? {})
    .flatMap(([group, rows]) => Object.entries(rows).map(([label, value]) => `${group} | ${label} | ${value}`))
    .join("\n");
}

export function parseSpecs(text) {
  const specifications = {};
  for (const [index, line] of text.split("\n").entries()) {
    if (!line.trim()) continue;
    const [group, label, ...rest] = line.split("|").map((part) => part.trim());
    const value = rest.join(" | ");
    if (!group || !label || !value) {
      throw new Error(`Specification line ${index + 1} needs: Group | Label | Value`);
    }
    if (!Object.hasOwn(specifications, group)) specifications[group] = {};
    specifications[group][label] = value;
  }
  return specifications;
}

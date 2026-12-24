/** Returns the item with the requested id, or throws the caller-provided error. */
export const findByIdOrThrow = <T extends { readonly id: string }>(
  items: readonly T[],
  id: string,
  error: (missing: string) => string,
): T => {
  const item = items.find((candidate) => candidate.id === id);
  if (item === undefined) throw new Error(error(id));
  return item;
};

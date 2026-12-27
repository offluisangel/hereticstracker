export const normalizeTeamName = (value: string) => value
  .normalize("NFKD")
  .replace(/[\u0300-\u036f]/g, "")
  .replace(/ø/gi, "o")
  .toLowerCase()
  .replace(/[^a-z0-9]/g, "")

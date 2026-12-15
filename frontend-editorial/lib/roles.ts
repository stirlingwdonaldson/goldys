

export function isOwner(seniority: string | null | undefined): boolean {
  return seniority?.trim().toUpperCase() === "OWNER";
}

/** Short display name: drop pharmacopeia and gastro-resistant filler words. Client-safe. */
export function shortJanName(product: string): string {
  return product
    .replace(/\bgastro[- ]resistan(t|ce)\b/gi, "")
    .replace(/\b(IP|BP|USP)\b/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

import crypto from "crypto";

export function generateUserKey(userId: string): string {
  return crypto
    .createHash("sha256")
    .update(userId)
    .digest("hex")
    .slice(0, 12)
    .toUpperCase();
}

export function maskEmail(email: string): string {
  if (!email || email === "[ERASED]") return "[ERASED]";
  const atIndex = email.indexOf("@");
  if (atIndex <= 0) return "*";
  const local = email.slice(0, atIndex);
  const domain = email.slice(atIndex);
  return `${local.slice(0, Math.min(2, local.length))}*${domain}`;
}

export function maskPhone(phone: string): string {
  if (!phone || phone === "[ERASED]") return "[ERASED]";
  const trimmed = phone.trim();
  if (trimmed.length <= 4) return "****";
  return `${trimmed.slice(0, 2)}*${trimmed.slice(-2)}`;
}

export function maskAddress(address: string): string {
  if (!address || address === "[ERASED]") return "[ERASED]";
  const parts = address.split(",").map((p) => p.trim());
  if (parts.length >= 2) {
    return `***, ${parts.slice(-2).join(", ")}`;
  }
  return `${address.slice(0, 6)}***`;
}

import crypto from "node:crypto";

const ALGO = "aes-256-gcm";
const IV_BYTES = 12;

function deriveKey(rawSecret: string): Buffer {
  const trimmed = rawSecret.trim();
  if (!trimmed) {
    throw new Error(
      "APP_ENCRYPTION_KEY não configurada no servidor para criptografar chaves BYOK."
    );
  }
  return crypto.createHash("sha256").update(trimmed).digest();
}

export function encryptSecret(plaintext: string, rawSecret: string): string {
  const key = deriveKey(rawSecret);
  const iv = crypto.randomBytes(IV_BYTES);
  const cipher = crypto.createCipheriv(ALGO, key, iv);
  const encrypted = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("base64")}.${tag.toString("base64")}.${encrypted.toString("base64")}`;
}

export function decryptSecret(payload: string, rawSecret: string): string {
  const parts = payload.split(".");
  if (parts.length !== 3) {
    throw new Error("Formato de segredo criptografado inválido.");
  }
  const [ivB64, tagB64, dataB64] = parts;
  const key = deriveKey(rawSecret);
  const decipher = crypto.createDecipheriv(
    ALGO,
    key,
    Buffer.from(ivB64, "base64")
  );
  decipher.setAuthTag(Buffer.from(tagB64, "base64"));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataB64, "base64")),
    decipher.final(),
  ]);
  return decrypted.toString("utf8");
}

export function maskApiKeyLast4(apiKey: string): string {
  const clean = apiKey.trim();
  return clean.slice(-4);
}

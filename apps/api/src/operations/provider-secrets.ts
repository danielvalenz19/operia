import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { ApiError } from "../workspace";

function readMasterKey() {
  const value = process.env.OPERIA_PROVIDER_MASTER_KEY ?? "";
  const key = Buffer.from(value, "base64");
  if (key.byteLength !== 32 || key.toString("base64") !== value) {
    throw new ApiError(503, "El cifrado de credenciales del proveedor requiere configuración.");
  }
  return key;
}

export function sealCredentials(context: string, value: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", readMasterKey(), iv);
  cipher.setAAD(Buffer.from(context));
  const sealed = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return ["v1", iv.toString("base64"), cipher.getAuthTag().toString("base64"), sealed.toString("base64")].join(".");
}

export function openCredentials(context: string, value: string) {
  const key = readMasterKey();
  try {
    const [version, iv, tag, sealed] = value.split(".");
    if (version !== "v1" || !iv || !tag || !sealed) throw new Error("Version");
    const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(iv, "base64"));
    decipher.setAAD(Buffer.from(context));
    decipher.setAuthTag(Buffer.from(tag, "base64"));
    return Buffer.concat([decipher.update(Buffer.from(sealed, "base64")), decipher.final()]).toString("utf8");
  } catch {
    throw new ApiError(503, "Las credenciales cifradas requieren revisión.");
  }
}

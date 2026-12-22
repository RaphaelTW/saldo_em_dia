import { randomBytes, createECDH } from "node:crypto";
import { writeFile } from "node:fs/promises";

// A aplicação local só usa chaves de desenvolvimento, geradas no primeiro uso.
const keys = createECDH("prime256v1");
keys.generateKeys();
try {
  await writeFile(
    new URL("../.dev.vars", import.meta.url),
    [
      "LUME_DATA_KEY=" + randomBytes(32).toString("base64"),
      "LUME_VAPID_PRIVATE=" + keys.getPrivateKey().toString("base64url"),
      "LUME_VAPID_PUBLIC=" + keys.getPublicKey().toString("base64url"),
      "",
    ].join("\n"),
    { flag: "wx", mode: 0o600 },
  );
  console.log("Chaves locais criadas em .dev.vars.");
} catch (error) {
  if (error.code !== "EEXIST") throw error;
  console.log("Configuração local já existente. Chaves preservadas.");
}

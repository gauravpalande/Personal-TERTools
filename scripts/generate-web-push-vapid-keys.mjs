import crypto from "node:crypto";

function base64UrlToBuffer(value) {
  const padding = "=".repeat((4 - (value.length % 4)) % 4);
  return Buffer.from(`${value}${padding}`.replace(/-/g, "+").replace(/_/g, "/"), "base64");
}

function bufferToBase64Url(value) {
  return Buffer.from(value)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

const { publicKey, privateKey } = crypto.generateKeyPairSync("ec", {
  namedCurve: "prime256v1",
});

const publicJwk = publicKey.export({ format: "jwk" });
const privateJwk = privateKey.export({ format: "jwk" });
const rawPublicKey = Buffer.concat([
  Buffer.from([0x04]),
  base64UrlToBuffer(publicJwk.x),
  base64UrlToBuffer(publicJwk.y),
]);

console.log(`WEB_PUSH_PUBLIC_KEY=${bufferToBase64Url(rawPublicKey)}`);
console.log(`WEB_PUSH_PRIVATE_KEY=${privateJwk.d}`);
console.log("WEB_PUSH_SUBJECT=mailto:admin@tertools.app");

// Prints a new VAPID key pair for Web Push. Run on your own computer: node scripts/generate-vapid-keys.mjs
// Copy the three lines into Vercel -> Settings -> Environment Variables. Keep the private key secret.
import crypto from "crypto";
var kp = crypto.generateKeyPairSync("ec", { namedCurve:"prime256v1" });
var j = kp.privateKey.export({ format:"jwk" });
var pub = Buffer.concat([Buffer.from([4]), Buffer.from(j.x, "base64url"), Buffer.from(j.y, "base64url")]);
console.log("VAPID_PUBLIC_KEY=" + pub.toString("base64url"));
console.log("VAPID_PRIVATE_KEY=" + j.d);
console.log("VAPID_SUBJECT=mailto:you@example.com");

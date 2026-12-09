/**
 * A software passkey authenticator: answers WebAuthn registration and
 * sign-in options the way a phone would, with an ES256 key and "none"
 * attestation. `origin` and `rpId` can be overridden to play a phishing page.
 */
import {
  createHash,
  generateKeyPairSync,
  randomBytes,
  sign,
} from "node:crypto";
import type { KeyObject } from "node:crypto";
import { isoCBOR } from "@simplewebauthn/server/helpers";

interface Credential {
  id: string;
  privateKey: KeyObject;
  userHandle: string;
  rpId: string;
  counter: number;
}

interface CreationOptions {
  challenge: string;
  rp: { id?: string };
  user: { id: string };
}

interface RequestOptions {
  challenge: string;
  rpId?: string;
  allowCredentials?: { id: string }[];
}

interface Overrides {
  origin?: string;
  rpId?: string;
  /** base64url; reuses an id another passkey already has. */
  credentialId?: string;
}

const sha256 = (data: string | Uint8Array) =>
  createHash("sha256").update(data).digest();
const b64url = (data: Uint8Array) => Buffer.from(data).toString("base64url");

const UP = 0x01;
const UV = 0x04;
const AT = 0x40;

export class VirtualAuthenticator {
  readonly credentials: Credential[] = [];

  constructor(private readonly origin: string) {}

  create(options: CreationOptions, overrides: Overrides = {}) {
    const rpId = overrides.rpId ?? options.rp.id ?? "localhost";
    const { privateKey, publicKey } = generateKeyPairSync("ec", {
      namedCurve: "P-256",
    });
    const jwk = publicKey.export({ format: "jwk" });
    const credentialId = overrides.credentialId
      ? Buffer.from(overrides.credentialId, "base64url")
      : randomBytes(16);
    const cosePublicKey = isoCBOR.encode(
      new Map<number, number | Uint8Array>([
        [1, 2],
        [3, -7],
        [-1, 1],
        [-2, Buffer.from(jwk.x ?? "", "base64url")],
        [-3, Buffer.from(jwk.y ?? "", "base64url")],
      ]),
    );
    const idLength = Buffer.alloc(2);
    idLength.writeUInt16BE(credentialId.length);
    const authData = Buffer.concat([
      sha256(rpId),
      Buffer.from([UP | UV | AT]),
      Buffer.alloc(4),
      Buffer.alloc(16),
      idLength,
      credentialId,
      cosePublicKey,
    ]);
    const attestationObject = isoCBOR.encode(
      new Map<string, string | Map<string, string> | Uint8Array>([
        ["fmt", "none"],
        ["attStmt", new Map<string, string>()],
        ["authData", authData],
      ]),
    );
    const id = b64url(credentialId);
    this.credentials.push({
      id,
      privateKey,
      userHandle: options.user.id,
      rpId,
      counter: 0,
    });
    return {
      id,
      rawId: id,
      type: "public-key",
      authenticatorAttachment: "platform",
      clientExtensionResults: {},
      response: {
        clientDataJSON: this.clientData(
          "webauthn.create",
          options.challenge,
          overrides,
        ),
        attestationObject: b64url(attestationObject),
        transports: ["internal"],
      },
    };
  }

  get(options: RequestOptions, overrides: Overrides = {}) {
    const allowed = new Set(options.allowCredentials?.map((c) => c.id));
    const credential = this.credentials.find(
      (c) => allowed.size === 0 || allowed.has(c.id),
    );
    if (!credential) throw new Error("no passkey for this request");
    credential.counter += 1;
    const counter = Buffer.alloc(4);
    counter.writeUInt32BE(credential.counter);
    const authData = Buffer.concat([
      sha256(overrides.rpId ?? credential.rpId),
      Buffer.from([UP | UV]),
      counter,
    ]);
    const clientDataJSON = this.clientData(
      "webauthn.get",
      options.challenge,
      overrides,
    );
    const signature = sign(
      "sha256",
      Buffer.concat([
        authData,
        sha256(Buffer.from(clientDataJSON, "base64url")),
      ]),
      credential.privateKey,
    );
    return {
      id: credential.id,
      rawId: credential.id,
      type: "public-key",
      authenticatorAttachment: "platform",
      clientExtensionResults: {},
      response: {
        clientDataJSON,
        authenticatorData: b64url(authData),
        signature: b64url(signature),
        userHandle: credential.userHandle,
      },
    };
  }

  private clientData(type: string, challenge: string, overrides: Overrides) {
    return b64url(
      Buffer.from(
        JSON.stringify({
          type,
          challenge,
          origin: overrides.origin ?? this.origin,
          crossOrigin: false,
        }),
      ),
    );
  }
}

/** What the share sheet was opened to share, read from its route params. */
export type ShareRequest =
  | { kind: "debate"; debateId: string }
  /** Your own mind change on this post; the server decides it is yours. */
  | { kind: "mind"; postId: string };

export type ShareParams = Record<string, string | string[] | undefined>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const one = (value: string | string[] | undefined) =>
  Array.isArray(value) ? value[0] : value;

export function shareParams(request: ShareRequest): Record<string, string> {
  switch (request.kind) {
    case "debate":
      return { debateId: request.debateId };
    case "mind":
      return { mindChangeOn: request.postId };
  }
}

export function parseShareParams(params: ShareParams): ShareRequest | null {
  const debateId = one(params.debateId);
  if (debateId && UUID.test(debateId)) return { kind: "debate", debateId };
  const postId = one(params.mindChangeOn);
  if (postId && UUID.test(postId)) return { kind: "mind", postId };
  return null;
}

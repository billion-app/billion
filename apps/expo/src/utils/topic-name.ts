/**
 * The everyday subject of a bill, for where space is short. Official titles
 * often read "Subject: detail.", and a newcomer needs the subject, not the
 * bill number.
 */
export function topicName(title: string): string {
  const [subject = ""] = title.split(/[:：]/u);
  const name = subject
    .replace(/[.。\s]+$/u, "")
    // "Act of 2026" says nothing to a reader scanning for a subject.
    .replace(/\s+Act(?:\s+of\s+\d{4})?$/u, "")
    .trim();
  return name || title.trim();
}

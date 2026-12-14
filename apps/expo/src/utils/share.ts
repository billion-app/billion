/**
 * Sharing out of the app.
 *
 * Every outbound share points at a web page (`/b/<id>` for a record, `/d/<id>`
 * for a debate, `/puzzle`) rather than at the App Store. A link that opens
 * something readable is worth forwarding; a link that opens an install prompt
 * is not, and the page carries the install ask anyway. UTMs are attached so
 * the referral can be traced back to the surface the reader shared from.
 */
import { Platform, Share } from "react-native";
import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";

import type { ShareLanguage, SharePage, ShareSurface } from "./share-url";
import { posthog } from "~/config/posthog";
import {
  isInstagramStoryAvailable,
  shareToInstagramStory,
} from "../../modules/instagram-story/src";
import { getBaseUrl } from "./base-url";
import { taggedShareUrl } from "./share-url";

export type { ShareSurface } from "./share-url";

interface ShareTarget {
  language?: ShareLanguage;
  contentId: string;
  contentType: string;
  title: string;
  surface: ShareSurface;
  /** Android chooser title, already in the reader's language. */
  dialogTitle?: string;
}

/** What analytics records about a share; never who it went to. */
export interface ShareEvent {
  content_id: string;
  content_type: string;
  surface: ShareSurface;
}

function eventOf(target: ShareTarget): ShareEvent {
  return {
    content_id: target.contentId,
    content_type: target.contentType,
    surface: target.surface,
  };
}

/**
 * `getBaseUrl` throws when it cannot work out where the API lives, which is a
 * development misconfiguration rather than something a reader should see as a
 * crash mid-share.
 */
export function shareBaseUrl(): string | null {
  try {
    return getBaseUrl().replace(/\/$/, "");
  } catch {
    return null;
  }
}

/** The public URL for a page, tagged with where the share came from. */
export function appShareUrl(
  page: SharePage,
  surface: ShareSurface,
  language: ShareLanguage = "en",
): string | null {
  const base = shareBaseUrl();
  return base ? taggedShareUrl(base, page, surface, language) : null;
}

/** The public URL for a record, tagged with where the share came from. */
export function shareUrlFor(
  contentId: string,
  surface: ShareSurface,
  language: ShareLanguage = "en",
): string | null {
  return appShareUrl({ kind: "record", id: contentId }, surface, language);
}

/**
 * The system share sheet on a link, with `message` as the text beside it.
 *
 * Resolves to whether the native share UI accepted the request. iOS reports
 * whether the reader completed or dismissed it; Android does not expose that
 * distinction, so reaching the chooser is the strongest truthful signal.
 */
export async function shareLink(
  url: string,
  message: string,
  event: ShareEvent,
): Promise<boolean> {
  try {
    const result = await Share.share(
      // iOS renders `url` as the rich link and `message` as the accompanying
      // text. Android has no separate URL field, so it has to go in the body
      // or it is simply dropped.
      Platform.OS === "ios"
        ? { message, url }
        : { message: `${message}\n\n${url}` },
    );

    if (Platform.OS === "android") {
      posthog.capture("content_share_sheet_opened", {
        ...event,
        format: "link",
      });
      return true;
    }

    const shared = result.action === Share.sharedAction;
    posthog.capture(shared ? "content_shared" : "content_share_dismissed", {
      ...event,
      format: "link",
    });
    return shared;
  } catch (error) {
    posthog.captureException(error as Error, {
      content_id: event.content_id,
      surface: event.surface,
    });
    return false;
  }
}

/** The system share sheet, on a record's link. */
export async function shareContentLink(target: ShareTarget): Promise<boolean> {
  const url = shareUrlFor(target.contentId, target.surface, target.language);
  if (!url) return false;
  return shareLink(url, target.title, eventOf(target));
}

/**
 * Downloads the story-shaped image rendered by the web app. Keeping rendering
 * on the server means the card can be redesigned without an App Store release.
 */
async function downloadStoryImage(target: ShareTarget): Promise<File> {
  const base = shareBaseUrl();
  if (!base) throw new Error("Share image URL is not configured");

  // `Paths.cache` always exists, so the download needs no directory setup,
  // and the OS reclaims the file when it needs the space. The name is fixed
  // per record so a re-share overwrites rather than accumulating.
  const destination = new File(
    Paths.cache,
    `billion-story-${target.contentId}-${target.language ?? "en"}.png`,
  );
  await File.downloadFileAsync(
    `${base}/b/${target.contentId}/story?lang=${target.language ?? "en"}`,
    destination,
    { idempotent: true },
  );
  return destination;
}

/** The system share sheet on an image file, such as a captured story card. */
async function shareImageFile(
  uri: string,
  dialogTitle: string,
  event: ShareEvent,
): Promise<boolean> {
  if (!(await Sharing.isAvailableAsync())) return false;

  await Sharing.shareAsync(uri, {
    mimeType: "image/png",
    UTI: "public.png",
    dialogTitle,
  });

  // expo-sharing reports nothing about what the reader picked — or whether
  // they picked anything — so this counts reaching the sheet, not sending.
  posthog.capture("content_share_sheet_opened", {
    ...event,
    format: "story_image",
  });
  return true;
}

/**
 * Copies a captured card to a file with a readable name. The share sheet's
 * header shows the file's name, and a capture's own name is a UUID.
 */
export async function nameShareFile(
  uri: string,
  name: string,
): Promise<string> {
  try {
    const named = new File(Paths.cache, name);
    await new File(uri).copy(named, { overwrite: true });
    return named.uri;
  } catch {
    return uri;
  }
}

/**
 * The native sheet with the card image and its link together. iOS accepts one
 * file `url` beside the `message`, so the link rides in the message text and
 * Messages, AirDrop, Copy and the rest come from the system. Android's
 * `Share` cannot carry a file, so it gets the image sheet.
 */
export async function shareCardImage(
  uri: string,
  link: string,
  message: string,
  dialogTitle: string,
  event: ShareEvent,
): Promise<boolean> {
  if (Platform.OS !== "ios") return shareImageFile(uri, dialogTitle, event);
  const result = await Share.share({
    message: `${message}\n${link}`,
    url: uri,
  });
  const shared = result.action === Share.sharedAction;
  posthog.capture(shared ? "content_shared" : "content_share_dismissed", {
    ...event,
    format: "story_image",
  });
  return shared;
}

/** Whether this build and device support the direct Instagram handoff. */
export async function canShareToInstagramStory(): Promise<boolean> {
  return isInstagramStoryAvailable();
}

/**
 * Opens Instagram's story composer with an image file already placed, or the
 * system share sheet on the image when Instagram can't take it.
 */
export async function shareImageFileToInstagramStory(
  uri: string,
  contentUrl: string | null,
  dialogTitle: string,
  event: ShareEvent,
): Promise<boolean> {
  if (
    (await canShareToInstagramStory()) &&
    (await shareToInstagramStory({
      fileUri: uri,
      contentUrl: contentUrl ?? undefined,
    }))
  ) {
    posthog.capture("content_story_composer_opened", {
      ...event,
      destination: "instagram_stories",
    });
    return true;
  }
  return shareImageFile(uri, dialogTitle, event);
}

/** Shares the image through the system chooser, without assuming a destination. */
export async function shareContentImage(target: ShareTarget): Promise<boolean> {
  const canShareSheet = await Sharing.isAvailableAsync();

  if (!canShareSheet) {
    // No way to hand a file anywhere (web). The link is the next best thing
    // and is what the reader was trying to do anyway.
    return shareContentLink(target);
  }

  try {
    const image = await downloadStoryImage(target);
    return shareImageFile(
      image.uri,
      target.dialogTitle ?? "Share this brief",
      eventOf(target),
    );
  } catch (error) {
    posthog.captureException(error as Error, {
      content_id: target.contentId,
      surface: target.surface,
    });
    return false;
  }
}

/** Opens Instagram's story composer with the rendered card already placed. */
export async function shareContentToInstagramStory(
  target: ShareTarget,
): Promise<boolean> {
  if (!(await canShareToInstagramStory())) return shareContentImage(target);

  try {
    const image = await downloadStoryImage(target);
    return await shareImageFileToInstagramStory(
      image.uri,
      shareUrlFor(target.contentId, target.surface, target.language),
      target.dialogTitle ?? "Share this brief",
      eventOf(target),
    );
  } catch (error) {
    posthog.captureException(error as Error, {
      content_id: target.contentId,
      surface: target.surface,
    });
    return false;
  }
}

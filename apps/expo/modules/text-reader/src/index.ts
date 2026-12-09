import { Platform } from "react-native";
import { requireOptionalNativeModule } from "expo";

/**
 * On-device text reading for screenshots of a source (owner, Dec 9).
 *
 * iOS only in this build: Apple Vision reads the text on the phone. Optional
 * at load, so Android and web import this and simply report that reading a
 * screenshot isn't available, and offer pasted text instead.
 */
interface TextReaderNativeModule {
  prepareImageAsync: (
    fileUri: string,
    maxDimension: number,
    quality: number,
  ) => Promise<PreparedImage>;
  recognizeTextAsync: (
    fileUri: string,
    languages: string[],
  ) => Promise<string[]>;
}

export interface PreparedImage {
  /** A local `file://` JPEG, upright. */
  uri: string;
  width: number;
  height: number;
  base64: string;
}

const native =
  requireOptionalNativeModule<TextReaderNativeModule>("TextReader");

export function isTextReaderAvailable(): boolean {
  return Platform.OS === "ios" && native !== null;
}

/** Shrinks a picked image to an upright JPEG for upload. */
export function prepareScreenshot(
  fileUri: string,
  maxDimension = 1600,
  quality = 0.8,
): Promise<PreparedImage> {
  if (!native) throw new Error("Reading screenshots isn't available here.");
  return native.prepareImageAsync(fileUri, maxDimension, quality);
}

/** The image's lines of text, top to bottom. `languages` are Vision codes, most likely first. */
export function readScreenshotText(
  fileUri: string,
  languages: string[],
): Promise<string[]> {
  if (!native) throw new Error("Reading screenshots isn't available here.");
  return native.recognizeTextAsync(fileUri, languages);
}

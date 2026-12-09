import ExpoModulesCore
import UIKit
import Vision

/**
 Reads the text in a screenshot of a source, on the device.

 A person quoting a page that blocks copying (a PDF, an app) adds a
 screenshot instead. The image is shrunk to an upright JPEG for upload, and
 Apple Vision reads its lines here, so the words never leave the phone until
 the person has confirmed or trimmed them.
 */
public final class TextReaderModule: Module {
  public func definition() -> ModuleDefinition {
    Name("TextReader")

    /**
     Redraws the image at `fileUri` upright, no larger than `maxDimension`
     points on its long side, as a JPEG at `quality` (0 to 1).
     */
    AsyncFunction("prepareImageAsync") { (fileUri: String, maxDimension: Double, quality: Double) -> [String: Any] in
      let image = try Self.loadImage(fileUri)
      let longest = max(image.size.width, image.size.height)
      let scale = longest > maxDimension ? maxDimension / longest : 1
      let size = CGSize(
        width: (image.size.width * scale).rounded(),
        height: (image.size.height * scale).rounded()
      )
      let format = UIGraphicsImageRendererFormat()
      format.scale = 1
      format.opaque = true
      let upright = UIGraphicsImageRenderer(size: size, format: format).image { _ in
        image.draw(in: CGRect(origin: .zero, size: size))
      }
      guard let data = upright.jpegData(compressionQuality: quality) else {
        throw TextReaderImageException()
      }
      let output = FileManager.default.temporaryDirectory
        .appendingPathComponent("quote-\(UUID().uuidString).jpg")
      try data.write(to: output)
      return [
        "uri": output.absoluteString,
        "width": Int(size.width),
        "height": Int(size.height),
        "base64": data.base64EncodedString(),
      ]
    }

    /**
     The lines of text in the image, top to bottom, recognised at the
     accurate level with language correction. `languages` are hints in
     Vision's codes ("en-US", "es-ES", "zh-Hans"), most likely first.
     */
    AsyncFunction("recognizeTextAsync") { (fileUri: String, languages: [String]) -> [String] in
      let image = try Self.loadImage(fileUri)
      guard let cgImage = image.cgImage else { throw TextReaderImageException() }
      let request = VNRecognizeTextRequest()
      request.recognitionLevel = .accurate
      request.usesLanguageCorrection = true
      let supported = (try? request.supportedRecognitionLanguages()) ?? []
      let hints = languages.filter { supported.contains($0) }
      if !hints.isEmpty {
        request.recognitionLanguages = hints
      }
      try VNImageRequestHandler(
        cgImage: cgImage,
        orientation: Self.orientation(image.imageOrientation),
        options: [:]
      ).perform([request])
      return (request.results ?? []).compactMap { $0.topCandidates(1).first?.string }
    }
  }

  private static func loadImage(_ fileUri: String) throws -> UIImage {
    guard
      let url = URL(string: fileUri),
      let data = try? Data(contentsOf: url),
      let image = UIImage(data: data)
    else {
      throw TextReaderImageException()
    }
    return image
  }

  private static func orientation(_ orientation: UIImage.Orientation) -> CGImagePropertyOrientation {
    switch orientation {
    case .up: return .up
    case .down: return .down
    case .left: return .left
    case .right: return .right
    case .upMirrored: return .upMirrored
    case .downMirrored: return .downMirrored
    case .leftMirrored: return .leftMirrored
    case .rightMirrored: return .rightMirrored
    @unknown default: return .up
    }
  }
}

internal final class TextReaderImageException: Exception {
  override var reason: String {
    "The image could not be read."
  }
}

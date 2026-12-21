import Foundation
import Vision
import PDFKit
import AppKit

// One JSON record per successfully recognized page. Page numbers are one-based.
guard CommandLine.arguments.count > 2,
      let book = PDFDocument(url: URL(fileURLWithPath: CommandLine.arguments[1])) else {
    exit(1)
}
for argument in CommandLine.arguments.dropFirst(2) {
    guard let number = Int(argument), let page = book.page(at: number - 1) else { continue }
    let bounds = page.bounds(for: .cropBox)
    let size = NSSize(width: 2200, height: 2200 * bounds.height / max(bounds.width, 1))
    let image = page.thumbnail(of: size, for: .cropBox)
    var rect = CGRect(origin: .zero, size: image.size)
    guard let cgImage = image.cgImage(forProposedRect: &rect, context: nil, hints: nil) else { continue }
    let request = VNRecognizeTextRequest()
    request.recognitionLevel = .accurate
    request.usesLanguageCorrection = false
    request.recognitionLanguages = ["ar-SA", "en-US"]
    do {
        try VNImageRequestHandler(cgImage: cgImage).perform([request])
        let lines = request.results?.compactMap { $0.topCandidates(1).first?.string } ?? []
        let output = try JSONSerialization.data(withJSONObject: ["page": number, "text": lines.joined(separator: "\n")])
        print(String(decoding: output, as: UTF8.self))
        fflush(stdout)
    } catch {
        fputs("OCR failed on page \(number): \(error)\n", stderr)
    }
}

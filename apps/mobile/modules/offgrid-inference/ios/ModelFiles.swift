import CryptoKit
import Foundation

struct ModelFileError: Error {
  let code: String
  let message: String
}

private final class CancelFlag {
  private let lock = NSLock()
  private var value = false

  var isSet: Bool {
    lock.lock()
    defer { lock.unlock() }
    return value
  }

  func set() {
    lock.lock()
    value = true
    lock.unlock()
  }
}

/// Model files on disk: downloading, verifying, importing and deleting.
///
/// This is the only code in OFFGRID that opens a network connection, and it
/// does so only to fetch a file the user asked for.
enum ModelFiles {
  private static let buffer = 256 * 1024
  private static let headroom: Int64 = 64 * 1024 * 1024
  private static let magic: [UInt8] = Array("GGUF".utf8)
  private static let lock = NSLock()
  private static var cancelled: [String: CancelFlag] = [:]

  static func requireSafeName(_ name: String) throws {
    let pattern = "^[A-Za-z0-9][A-Za-z0-9._-]{0,200}\\.gguf$"
    if name.range(of: pattern, options: [.regularExpression, .caseInsensitive]) == nil {
      throw ModelFileError(code: "ERR_INVALID_ARGUMENT", message: "\"\(name)\" is not a valid model file name.")
    }
  }

  static func cancel(_ filename: String) {
    lock.lock()
    let flag = cancelled[filename]
    lock.unlock()
    flag?.set()
  }

  /// Registers `filename` as busy. Returns nil if it already is.
  private static func begin(_ filename: String) -> CancelFlag? {
    lock.lock()
    defer { lock.unlock() }
    if cancelled[filename] != nil { return nil }
    let flag = CancelFlag()
    cancelled[filename] = flag
    return flag
  }

  private static func end(_ filename: String) {
    lock.lock()
    cancelled[filename] = nil
    lock.unlock()
  }

  static func freeBytes(at directory: URL) -> Int64 {
    let values = try? directory.resourceValues(forKeys: [.volumeAvailableCapacityForImportantUsageKey])
    return values?.volumeAvailableCapacityForImportantUsage ?? 0
  }

  static func size(of url: URL) -> Int64 {
    let attributes = try? FileManager.default.attributesOfItem(atPath: url.path)
    return (attributes?[.size] as? NSNumber)?.int64Value ?? 0
  }

  /// Downloads `url` to `directory/filename`, resuming a partial download if
  /// one exists, and verifies it against `sha256` before it becomes visible.
  /// Blocks until the download ends. `onProgress` receives (bytes so far, total bytes or -1).
  static func download(
    url: String, directory: URL, filename: String, sha256: String?,
    onProgress: @escaping (Int64, Int64) -> Void
  ) throws -> URL {
    try requireSafeName(filename)
    guard url.hasPrefix("https://"), let source = URL(string: url) else {
      throw ModelFileError(code: "ERR_INVALID_ARGUMENT", message: "Models are only downloaded over HTTPS.")
    }
    try? FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
    guard let flag = begin(filename) else {
      throw ModelFileError(code: "ERR_BUSY", message: "\(filename) is already being downloaded.")
    }
    defer { end(filename) }

    let target = directory.appendingPathComponent(filename)
    let part = directory.appendingPathComponent("\(filename).part")
    let transfer = Transfer(source: source, part: part, directory: directory, flag: flag, onProgress: onProgress)
    let (received, digest) = try transfer.run()

    if let sha256, digest.caseInsensitiveCompare(sha256) != .orderedSame {
      try? FileManager.default.removeItem(at: part)
      throw ModelFileError(code: "ERR_CHECKSUM", message: "The downloaded file does not match its published checksum and was deleted.")
    }
    try? FileManager.default.removeItem(at: target)
    do {
      try FileManager.default.moveItem(at: part, to: target)
    } catch {
      throw ModelFileError(code: "ERR_DOWNLOAD", message: "The downloaded file could not be saved.")
    }
    onProgress(received, received)
    return target
  }

  /// One HTTPS transfer into a `.part` file, hashed as it arrives.
  private final class Transfer: NSObject, URLSessionDataDelegate {
    private let source: URL
    private let part: URL
    private let directory: URL
    private let flag: CancelFlag
    private let onProgress: (Int64, Int64) -> Void
    private let done = DispatchSemaphore(value: 0)

    private var hasher = SHA256()
    private var handle: FileHandle?
    private var received: Int64 = 0
    private var total: Int64 = -1
    private var failure: ModelFileError?
    private var restart = false
    private var lastReport = Date.distantPast

    init(source: URL, part: URL, directory: URL, flag: CancelFlag, onProgress: @escaping (Int64, Int64) -> Void) {
      self.source = source
      self.part = part
      self.directory = directory
      self.flag = flag
      self.onProgress = onProgress
    }

    func run() throws -> (Int64, String) {
      // A resumed download still has to be hashed from its first byte.
      if FileManager.default.fileExists(atPath: part.path) {
        try hashExisting()
      } else {
        FileManager.default.createFile(atPath: part.path, contents: nil)
      }

      let configuration = URLSessionConfiguration.ephemeral
      configuration.httpCookieStorage = nil
      configuration.urlCache = nil
      configuration.timeoutIntervalForRequest = 30
      configuration.waitsForConnectivity = false
      // Identify as a generic client: no device, app-version or user information is sent.
      configuration.httpAdditionalHeaders = ["User-Agent": "offgrid", "Accept-Encoding": "identity"]
      let queue = OperationQueue()
      queue.maxConcurrentOperationCount = 1
      let session = URLSession(configuration: configuration, delegate: self, delegateQueue: queue)
      defer { session.finishTasksAndInvalidate() }

      while true {
        restart = false
        failure = nil
        handle = try? FileHandle(forWritingTo: part)
        guard let handle else { throw ModelFileError(code: "ERR_DOWNLOAD", message: "The download could not be saved to storage.") }
        handle.seekToEndOfFile()

        var request = URLRequest(url: source)
        if received > 0 { request.setValue("bytes=\(received)-", forHTTPHeaderField: "Range") }
        let task = session.dataTask(with: request)
        task.resume()
        // Poll so a cancel is noticed even while no data is arriving.
        while done.wait(timeout: .now() + 0.25) == .timedOut {
          if flag.isSet { task.cancel() }
        }
        try? handle.synchronize()
        try? handle.close()
        self.handle = nil

        if flag.isSet { throw ModelFileError(code: "ERR_CANCELLED", message: "The download was cancelled.") }
        if restart {
          // The partial file is not a prefix of what the server has. Start again from the beginning.
          try? FileManager.default.removeItem(at: part)
          FileManager.default.createFile(atPath: part.path, contents: nil)
          received = 0
          hasher = SHA256()
          continue
        }
        if let failure { throw failure }
        break
      }

      if total >= 0 && received != total {
        throw ModelFileError(code: "ERR_DOWNLOAD", message: "The connection closed before the download finished. Start it again to resume.")
      }
      let digest = hasher.finalize().map { String(format: "%02x", $0) }.joined()
      return (received, digest)
    }

    private func hashExisting() throws {
      guard let input = InputStream(url: part) else { return }
      input.open()
      defer { input.close() }
      var bytes = [UInt8](repeating: 0, count: ModelFiles.buffer)
      while true {
        let n = input.read(&bytes, maxLength: bytes.count)
        if n <= 0 { break }
        hasher.update(data: Data(bytes[0..<n]))
        received += Int64(n)
        if flag.isSet { throw ModelFileError(code: "ERR_CANCELLED", message: "The download was cancelled.") }
      }
    }

    func urlSession(
      _ session: URLSession, dataTask: URLSessionDataTask, didReceive response: URLResponse,
      completionHandler: @escaping (URLSession.ResponseDisposition) -> Void
    ) {
      let status = (response as? HTTPURLResponse)?.statusCode ?? 0
      if status == 416 {
        restart = true
        completionHandler(.cancel)
        return
      }
      if status == 200 && received > 0 {
        // The server ignored the range request and is sending the whole file.
        handle?.truncateFile(atOffset: 0)
        received = 0
        hasher = SHA256()
      } else if status != 200 && status != 206 {
        failure = ModelFileError(code: "ERR_DOWNLOAD", message: "The server answered with status \(status).")
        completionHandler(.cancel)
        return
      }
      let remaining = response.expectedContentLength
      total = remaining >= 0 ? received + remaining : -1
      if remaining > 0 && ModelFiles.freeBytes(at: directory) < remaining + ModelFiles.headroom {
        failure = ModelFileError(code: "ERR_NO_SPACE", message: "There is not enough free storage for this model.")
        completionHandler(.cancel)
        return
      }
      onProgress(received, total)
      completionHandler(.allow)
    }

    func urlSession(_ session: URLSession, dataTask: URLSessionDataTask, didReceive data: Data) {
      do {
        try handle?.write(contentsOf: data)
      } catch {
        failure = ModelFileError(code: "ERR_DOWNLOAD", message: "The download could not be saved to storage.")
        dataTask.cancel()
        return
      }
      hasher.update(data: data)
      received += Int64(data.count)
      let now = Date()
      if now.timeIntervalSince(lastReport) > 0.25 {
        lastReport = now
        onProgress(received, total)
      }
    }

    func urlSession(_ session: URLSession, task: URLSessionTask, didCompleteWithError error: Error?) {
      if let error, failure == nil, !restart, !flag.isSet {
        // The partial file is kept so the download can resume.
        failure = ModelFileError(code: "ERR_DOWNLOAD", message: error.localizedDescription)
      }
      done.signal()
    }
  }

  /// Moves a file that is already inside the app's storage into the models folder.
  static func importFile(source: URL, directory: URL, filename: String) throws -> URL {
    try requireSafeName(filename)
    var isDirectory: ObjCBool = false
    guard FileManager.default.fileExists(atPath: source.path, isDirectory: &isDirectory), !isDirectory.boolValue else {
      throw ModelFileError(code: "ERR_INVALID_ARGUMENT", message: "The selected file could not be read.")
    }
    try? FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
    let target = directory.appendingPathComponent(filename)
    if FileManager.default.fileExists(atPath: target.path) {
      throw ModelFileError(code: "ERR_EXISTS", message: "A model named \(filename) is already on this device.")
    }
    do {
      try FileManager.default.moveItem(at: source, to: target)
    } catch {
      throw ModelFileError(code: "ERR_IMPORT", message: "The model could not be saved.")
    }
    return target
  }

  /// Copies a model the user picked in the Files picker into the models folder.
  /// The file must start with the GGUF signature; anything else is refused
  /// before it takes up storage. `size` is -1 when the picker does not report
  /// one. `onProgress` receives (bytes so far, total bytes or -1).
  static func importStream(
    source: URL, size: Int64, directory: URL, filename: String,
    onProgress: (Int64, Int64) -> Void
  ) throws -> URL {
    try requireSafeName(filename)
    try? FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
    let target = directory.appendingPathComponent(filename)
    if FileManager.default.fileExists(atPath: target.path) {
      throw ModelFileError(code: "ERR_EXISTS", message: "A model named \(filename) is already on this device.")
    }
    if size > 0 && freeBytes(at: directory) < size + headroom {
      throw ModelFileError(code: "ERR_NO_SPACE", message: "There is not enough free storage for this model.")
    }
    guard let flag = begin(filename) else {
      throw ModelFileError(code: "ERR_BUSY", message: "\(filename) is already being copied.")
    }
    defer { end(filename) }

    guard let input = InputStream(url: source) else {
      throw ModelFileError(code: "ERR_IMPORT", message: "The selected file could not be opened.")
    }
    input.open()
    defer { input.close() }

    // Not ".part": that suffix marks a download that can be resumed, and a copy cannot.
    let temporary = directory.appendingPathComponent("\(filename).importing")
    try? FileManager.default.removeItem(at: temporary)
    FileManager.default.createFile(atPath: temporary.path, contents: nil)
    defer { try? FileManager.default.removeItem(at: temporary) }
    guard let output = try? FileHandle(forWritingTo: temporary) else {
      throw ModelFileError(code: "ERR_IMPORT", message: "The model could not be saved.")
    }
    defer { try? output.close() }

    var bytes = [UInt8](repeating: 0, count: buffer)
    var copied: Int64 = 0
    var lastReport = Date.distantPast
    while true {
      if flag.isSet { throw ModelFileError(code: "ERR_CANCELLED", message: "The import was cancelled.") }
      let n = input.read(&bytes, maxLength: bytes.count)
      if n < 0 {
        throw ModelFileError(code: "ERR_IMPORT", message: input.streamError?.localizedDescription ?? "The file could not be copied.")
      }
      if n == 0 { break }
      if copied == 0 && (n < magic.count || Array(bytes[0..<magic.count]) != magic) {
        throw ModelFileError(code: "ERR_NOT_GGUF", message: "That file is not a GGUF model. OFFGRID runs models in the GGUF format.")
      }
      do {
        try output.write(contentsOf: Data(bytes[0..<n]))
      } catch {
        throw ModelFileError(code: "ERR_IMPORT", message: "The file could not be copied. The device may be out of storage.")
      }
      copied += Int64(n)
      let now = Date()
      if now.timeIntervalSince(lastReport) > 0.25 {
        lastReport = now
        onProgress(copied, size)
      }
    }
    if copied < Int64(magic.count) {
      throw ModelFileError(code: "ERR_NOT_GGUF", message: "That file is empty.")
    }
    try? output.synchronize()
    do {
      try FileManager.default.moveItem(at: temporary, to: target)
    } catch {
      throw ModelFileError(code: "ERR_IMPORT", message: "The model could not be saved.")
    }
    onProgress(copied, copied)
    return target
  }

  /// Deletes a model file, and any partial download of it. Only files inside `directories` can be deleted.
  static func delete(path: String, directories: [URL]) throws -> Bool {
    let file = URL(fileURLWithPath: path).resolvingSymlinksInPath().standardizedFileURL
    let parent = file.deletingLastPathComponent().path
    let allowed = directories.contains { $0.resolvingSymlinksInPath().standardizedFileURL.path == parent }
    guard allowed, file.pathExtension.lowercased() == "gguf" else {
      throw ModelFileError(code: "ERR_INVALID_ARGUMENT", message: "Only model files in OFFGRID's models folder can be deleted.")
    }
    try? FileManager.default.removeItem(atPath: file.path + ".part")
    do {
      try FileManager.default.removeItem(at: file)
      return true
    } catch {
      return false
    }
  }

  /// Bytes already downloaded for each unfinished download, by file name.
  static func partials(directories: [URL]) -> [String: Int64] {
    var result: [String: Int64] = [:]
    for directory in directories {
      let names = (try? FileManager.default.contentsOfDirectory(atPath: directory.path)) ?? []
      for name in names where name.lowercased().hasSuffix(".gguf.part") {
        result[String(name.dropLast(5))] = size(of: directory.appendingPathComponent(name))
      }
    }
    return result
  }
}

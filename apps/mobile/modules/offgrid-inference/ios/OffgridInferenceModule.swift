import ExpoModulesCore
import Foundation
import PDFKit

struct LoadOptions: Record {
  @Field var path: String = ""
  @Field var contextSize: Int = 4096
  @Field var threads: Int = 0
  @Field var gpuLayers: Int = 0
}

struct MessageRecord: Record {
  @Field var role: String = ""
  @Field var content: String = ""
}

struct GenerateOptions: Record {
  @Field var maxTokens: Int = 0
  @Field var temperature: Double = 0.7
  @Field var topP: Double = 0.9
  @Field var topK: Int = 40
  @Field var minP: Double = 0.05
  @Field var repeatPenalty: Double = 1.05
  @Field var seed: Int = -1
}

struct DownloadOptions: Record {
  @Field var url: String = ""
  @Field var filename: String = ""
  @Field var sha256: String?
}

private func inferenceError(_ code: String, _ message: String) -> Exception {
  Exception(name: code, description: message, code: code)
}

private func rethrow<T>(_ work: () throws -> T) throws -> T {
  do {
    return try work()
  } catch let error as ModelFileError {
    throw inferenceError(error.code, error.message)
  }
}

public class OffgridInferenceModule: Module {
  private let engine = OGEngine()

  // Loading and generating block for a long time; they run on their own queue, one at a time.
  private let worker = DispatchQueue(label: "ai.offgrid.inference", qos: .userInitiated)
  // Downloads and copies run beside inference, and beside each other.
  private let files = DispatchQueue(label: "ai.offgrid.files", qos: .utility, attributes: .concurrent)

  /// The folder the app reads model files from. It appears in the Files app under "On My iPhone",
  /// so models can also be put there by hand.
  private func modelDirectory() -> URL {
    let documents = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
    var directory = documents.appendingPathComponent("models", isDirectory: true)
    if !FileManager.default.fileExists(atPath: directory.path) {
      try? FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
      // Models are large and can be downloaded again; keep them out of device backups.
      var values = URLResourceValues()
      values.isExcludedFromBackup = true
      try? directory.setResourceValues(values)
    }
    return directory
  }

  private func fileMap(_ url: URL) -> [String: Any] {
    ["path": url.path, "name": url.lastPathComponent, "sizeBytes": Double(ModelFiles.size(of: url))]
  }

  private func deviceModel() -> String {
    if let simulated = ProcessInfo.processInfo.environment["SIMULATOR_MODEL_IDENTIFIER"] {
      return "Apple \(simulated) (simulator)"
    }
    var system = utsname()
    uname(&system)
    let machine = withUnsafeBytes(of: &system.machine) { raw in
      String(decoding: raw.prefix(while: { $0 != 0 }), as: UTF8.self)
    }
    return "Apple \(machine)"
  }

  public func definition() -> ModuleDefinition {
    Name("OffgridInference")

    Events("onLoadProgress", "onToken", "onDownloadProgress", "onImportProgress")

    Function("getBackendVersion") { OGEngine.backendVersion }

    Function("getDeviceInfo") { () -> [String: Any] in
      [
        "totalRamBytes": Double(ProcessInfo.processInfo.physicalMemory),
        // What this app may still allocate before iOS closes it, which is less than the free memory of the device.
        "availableRamBytes": Double(os_proc_available_memory()),
        "cpuCores": ProcessInfo.processInfo.activeProcessorCount,
        "abis": ["arm64"],
        "model": self.deviceModel(),
        "osVersion": "iOS \(UIDevice.current.systemVersion)"
      ]
    }

    Function("getModelDirectories") { [self.modelDirectory().path] }

    Function("listModelFiles") { () -> [[String: Any]] in
      let directory = self.modelDirectory()
      let names = (try? FileManager.default.contentsOfDirectory(atPath: directory.path)) ?? []
      return names
        .filter { $0.lowercased().hasSuffix(".gguf") }
        .sorted { $0.lowercased() < $1.lowercased() }
        .map { self.fileMap(directory.appendingPathComponent($0)) }
    }

    Function("getModelInfo") { self.engine.modelInfo() }

    Function("getFreeStorageBytes") { Double(ModelFiles.freeBytes(at: self.modelDirectory())) }

    // Unfinished downloads: file name -> bytes received so far.
    Function("getPartialDownloads") {
      ModelFiles.partials(directories: [self.modelDirectory()]).mapValues { Double($0) }
    }

    AsyncFunction("downloadModel") { (options: DownloadOptions) -> [String: Any] in
      let filename = options.filename
      let file = try rethrow {
        try ModelFiles.download(
          url: options.url, directory: self.modelDirectory(), filename: filename, sha256: options.sha256
        ) { received, total in
          self.sendEvent("onDownloadProgress", ["filename": filename, "receivedBytes": Double(received), "totalBytes": Double(total)])
        }
      }
      return self.fileMap(file)
    }.runOnQueue(files)

    Function("cancelDownload") { (filename: String) in ModelFiles.cancel(filename) }

    AsyncFunction("importModel") { (sourcePath: String, filename: String) -> [String: Any] in
      let source = sourcePath.hasPrefix("file://") ? URL(string: sourcePath) : URL(fileURLWithPath: sourcePath)
      guard let source else { throw inferenceError("ERR_INVALID_ARGUMENT", "The selected file could not be read.") }
      let file = try rethrow { try ModelFiles.importFile(source: source, directory: self.modelDirectory(), filename: filename) }
      return self.fileMap(file)
    }.runOnQueue(files)

    // Copies a file chosen in the Files picker into the models folder.
    AsyncFunction("importModelFromUri") { (uri: String, filename: String, sizeBytes: Double) -> [String: Any] in
      guard let source = URL(string: uri), source.isFileURL else {
        throw inferenceError("ERR_IMPORT", "The selected file could not be opened.")
      }
      // Files outside the app (iCloud Drive, another app's folder) are readable only inside this scope.
      let scoped = source.startAccessingSecurityScopedResource()
      defer { if scoped { source.stopAccessingSecurityScopedResource() } }
      let file = try rethrow {
        try ModelFiles.importStream(
          source: source, size: Int64(sizeBytes), directory: self.modelDirectory(), filename: filename
        ) { copied, total in
          self.sendEvent("onImportProgress", ["filename": filename, "receivedBytes": Double(copied), "totalBytes": Double(total)])
        }
      }
      // The picker may have handed over a temporary copy; it is no longer needed.
      let temporary = FileManager.default.temporaryDirectory.resolvingSymlinksInPath().path
      let caches = FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask)[0].resolvingSymlinksInPath().path
      let path = source.resolvingSymlinksInPath().path
      if path.hasPrefix(temporary) || path.hasPrefix(caches) {
        try? FileManager.default.removeItem(at: source)
      }
      return self.fileMap(file)
    }.runOnQueue(files)

    // Reads the text of each page of a PDF the user picked for the library. Nothing is rendered or uploaded.
    AsyncFunction("extractPdfText") { (uri: String) -> [String: Any] in
      guard let source = URL(string: uri), source.isFileURL else {
        throw inferenceError("ERR_PDF", "The PDF could not be opened.")
      }
      let scoped = source.startAccessingSecurityScopedResource()
      defer { if scoped { source.stopAccessingSecurityScopedResource() } }
      guard let document = PDFDocument(url: source) else {
        throw inferenceError("ERR_PDF", "This file could not be read as a PDF. It may be damaged.")
      }
      if document.isLocked {
        throw inferenceError("ERR_PDF_LOCKED", "This PDF is protected with a password and cannot be read.")
      }
      if document.pageCount > 2000 {
        throw inferenceError("ERR_PDF", "This PDF has \(document.pageCount) pages, which is more than the library can take.")
      }
      let pages = (0..<document.pageCount).map { document.page(at: $0)?.string ?? "" }
      return ["pages": pages]
    }.runOnQueue(files)

    AsyncFunction("deleteModel") { (path: String) -> Bool in
      try rethrow { try ModelFiles.delete(path: path, directories: [self.modelDirectory()]) }
    }.runOnQueue(files)

    AsyncFunction("loadModel") { (options: LoadOptions) -> [String: Any]? in
      var lastPercent = -1
      let status = self.engine.loadPath(
        options.path, contextSize: options.contextSize, threads: options.threads, gpuLayers: options.gpuLayers
      ) { progress in
        let percent = Int(progress * 100)
        if percent != lastPercent {
          lastPercent = percent
          self.sendEvent("onLoadProgress", ["progress": Double(progress)])
        }
        return true
      }
      if status != 0 { throw inferenceError(Self.errorCode(status), self.engine.lastError) }
      return self.engine.modelInfo()
    }.runOnQueue(worker)

    AsyncFunction("unloadModel") {
      self.engine.unload()
    }.runOnQueue(worker)

    AsyncFunction("generate") { (requestId: String, messages: [MessageRecord], options: GenerateOptions) -> [String: Any] in
      let result = self.engine.generate(
        withRoles: messages.map { $0.role },
        contents: messages.map { $0.content },
        maxTokens: options.maxTokens,
        topK: options.topK,
        seed: options.seed,
        temperature: Float(options.temperature),
        topP: Float(options.topP),
        minP: Float(options.minP),
        repeatPenalty: Float(options.repeatPenalty)
      ) { text in
        self.sendEvent("onToken", ["requestId": requestId, "text": text])
        return true
      }
      let status = result["status"]?.intValue ?? -1
      if status != 0 { throw inferenceError(Self.errorCode(status), self.engine.lastError) }
      let stop = result["stopReason"]?.intValue ?? 0
      return [
        "promptTokens": result["promptTokens"]?.intValue ?? 0,
        "cachedTokens": result["cachedTokens"]?.intValue ?? 0,
        "generatedTokens": result["generatedTokens"]?.intValue ?? 0,
        "droppedMessages": result["droppedMessages"]?.intValue ?? 0,
        "promptMs": result["promptMs"]?.doubleValue ?? 0,
        "firstTokenMs": result["firstTokenMs"]?.doubleValue ?? 0,
        "generationMs": result["generationMs"]?.doubleValue ?? 0,
        "stopReason": Self.stopReasons.indices.contains(stop) ? Self.stopReasons[stop] : "end"
      ]
    }.runOnQueue(worker)

    // Safe from any thread; takes effect within one token.
    Function("cancel") { self.engine.cancel() }

    OnDestroy {
      self.engine.cancel()
    }
  }

  private static let stopReasons = ["end", "max_tokens", "cancelled", "context_full"]

  private static func errorCode(_ status: Int) -> String {
    switch status {
    case 1: return "ERR_INVALID_ARGUMENT"
    case 2: return "ERR_MODEL_LOAD"
    case 3: return "ERR_NO_MODEL"
    case 4: return "ERR_PROMPT"
    case 5: return "ERR_CONTEXT_FULL"
    case 6: return "ERR_INFERENCE"
    case 7: return "ERR_CANCELLED"
    default: return "ERR_UNKNOWN"
    }
  }
}

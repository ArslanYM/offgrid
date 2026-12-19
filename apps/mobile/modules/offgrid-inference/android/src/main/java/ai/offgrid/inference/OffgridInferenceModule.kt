package ai.offgrid.inference

import android.app.ActivityManager
import android.content.Context
import android.net.Uri
import android.os.Build
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.asCoroutineDispatcher
import kotlinx.coroutines.withContext
import java.io.File
import java.util.concurrent.Executors

class LoadOptions : Record {
  @Field val path: String = ""
  @Field val contextSize: Int = 4096
  @Field val threads: Int = 0
  @Field val gpuLayers: Int = 0
}

class MessageRecord : Record {
  @Field val role: String = ""
  @Field val content: String = ""
}

class GenerateOptions : Record {
  @Field val maxTokens: Int = 0
  @Field val temperature: Float = 0.7f
  @Field val topP: Float = 0.9f
  @Field val topK: Int = 40
  @Field val minP: Float = 0.05f
  @Field val repeatPenalty: Float = 1.05f
  @Field val seed: Int = -1
}

class DownloadOptions : Record {
  @Field val url: String = ""
  @Field val filename: String = ""
  @Field val sha256: String? = null
}

class InferenceException(code: String, message: String) : CodedException(code, message, null)

class OffgridInferenceModule : Module() {
  private var engine: NativeEngine? = null

  // Loading and generating block for a long time; they run on their own thread, one at a time.
  private val worker = Executors.newSingleThreadExecutor { Thread(it, "offgrid-inference") }
  private val dispatcher = worker.asCoroutineDispatcher()

  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  private fun engine(): NativeEngine = engine ?: NativeEngine().also { engine = it }

  /** Folders the app reads model files from. The first is reachable over USB; the second is private. */
  private fun modelDirectories(): List<File> = listOfNotNull(
    context.getExternalFilesDir("models"),
    File(context.filesDir, "models")
  ).onEach { it.mkdirs() }

  private fun modelInfoMap(e: NativeEngine): Map<String, Any?>? {
    val numbers = DoubleArray(6)
    val description = e.modelInfo(numbers) ?: return null
    return mapOf(
      "description" to description,
      "sizeBytes" to numbers[0],
      "parameterCount" to numbers[1],
      "trainedContextSize" to numbers[2].toInt(),
      "contextSize" to numbers[3].toInt(),
      "threads" to numbers[4].toInt(),
      "loadMs" to numbers[5]
    )
  }

  override fun definition() = ModuleDefinition {
    Name("OffgridInference")

    Events("onLoadProgress", "onToken", "onDownloadProgress", "onImportProgress")

    Function("getBackendVersion") { engine().backendVersion }

    Function("getDeviceInfo") {
      val memory = ActivityManager.MemoryInfo()
      (context.getSystemService(Context.ACTIVITY_SERVICE) as ActivityManager).getMemoryInfo(memory)
      mapOf(
        "totalRamBytes" to memory.totalMem.toDouble(),
        "availableRamBytes" to memory.availMem.toDouble(),
        "cpuCores" to Runtime.getRuntime().availableProcessors(),
        "abis" to Build.SUPPORTED_ABIS.toList(),
        "model" to "${Build.MANUFACTURER} ${Build.MODEL}",
        "osVersion" to "Android ${Build.VERSION.RELEASE}"
      )
    }

    Function("getModelDirectories") { modelDirectories().map { it.absolutePath } }

    Function("listModelFiles") {
      modelDirectories().flatMap { dir ->
        dir.listFiles { file -> file.isFile && file.name.endsWith(".gguf", ignoreCase = true) }.orEmpty().toList()
      }.sortedBy { it.name.lowercase() }.map {
        mapOf("path" to it.absolutePath, "name" to it.name, "sizeBytes" to it.length().toDouble())
      }
    }

    Function("getModelInfo") { engine?.let { modelInfoMap(it) } }

    Function("getFreeStorageBytes") { modelDirectories().first().usableSpace.toDouble() }

    // Unfinished downloads: file name -> bytes received so far.
    Function("getPartialDownloads") { ModelFiles.partials(modelDirectories()).mapValues { it.value.toDouble() } }

    AsyncFunction("downloadModel") Coroutine { options: DownloadOptions ->
      withContext(Dispatchers.IO) {
        try {
          val file = ModelFiles.download(options.url, modelDirectories().first(), options.filename, options.sha256) { received, total ->
            sendEvent(
              "onDownloadProgress",
              mapOf("filename" to options.filename, "receivedBytes" to received.toDouble(), "totalBytes" to total.toDouble())
            )
          }
          mapOf("path" to file.absolutePath, "name" to file.name, "sizeBytes" to file.length().toDouble())
        } catch (e: ModelFileException) {
          throw InferenceException(e.code, e.message ?: "The download failed.")
        }
      }
    }

    Function("cancelDownload") { filename: String -> ModelFiles.cancel(filename) }

    AsyncFunction("importModel") Coroutine { sourcePath: String, filename: String ->
      withContext(Dispatchers.IO) {
        try {
          val file = ModelFiles.import(File(sourcePath.removePrefix("file://")), modelDirectories().first(), filename)
          mapOf("path" to file.absolutePath, "name" to file.name, "sizeBytes" to file.length().toDouble())
        } catch (e: ModelFileException) {
          throw InferenceException(e.code, e.message ?: "The import failed.")
        }
      }
    }

    // Copies a file chosen in the system file picker (a content:// address) into the models folder.
    AsyncFunction("importModelFromUri") Coroutine { uri: String, filename: String, sizeBytes: Double ->
      withContext(Dispatchers.IO) {
        try {
          val input = context.contentResolver.openInputStream(Uri.parse(uri))
            ?: throw ModelFileException("ERR_IMPORT", "The selected file could not be opened.")
          val file = input.use {
            ModelFiles.importStream(it, sizeBytes.toLong(), modelDirectories().first(), filename) { copied, total ->
              sendEvent(
                "onImportProgress",
                mapOf("filename" to filename, "receivedBytes" to copied.toDouble(), "totalBytes" to total.toDouble())
              )
            }
          }
          mapOf("path" to file.absolutePath, "name" to file.name, "sizeBytes" to file.length().toDouble())
        } catch (e: ModelFileException) {
          throw InferenceException(e.code, e.message ?: "The import failed.")
        } catch (e: SecurityException) {
          throw InferenceException("ERR_IMPORT", "OFFGRID was not allowed to read that file.")
        } catch (e: java.io.FileNotFoundException) {
          throw InferenceException("ERR_IMPORT", "The selected file could not be opened.")
        }
      }
    }

    // Reads the text of each page of a PDF the user picked for the library. Nothing is rendered or uploaded.
    AsyncFunction("extractPdfText") Coroutine { uri: String ->
      withContext(Dispatchers.IO) {
        try {
          val pages = PdfText.pages(context, Uri.parse(uri))
          mapOf("pages" to pages)
        } catch (e: PdfTextException) {
          throw InferenceException(e.code, e.message ?: "The PDF could not be read.")
        }
      }
    }

    AsyncFunction("deleteModel") Coroutine { path: String ->
      withContext(Dispatchers.IO) {
        try {
          ModelFiles.delete(path, modelDirectories())
        } catch (e: ModelFileException) {
          throw InferenceException(e.code, e.message ?: "The file could not be deleted.")
        }
      }
    }

    AsyncFunction("loadModel") Coroutine { options: LoadOptions ->
      withContext(dispatcher) {
        val e = engine()
        var lastPercent = -1
        val status = e.load(options.path, options.contextSize, options.threads, options.gpuLayers) { progress ->
          val percent = (progress * 100).toInt()
          if (percent != lastPercent) {
            lastPercent = percent
            sendEvent("onLoadProgress", mapOf("progress" to progress.toDouble()))
          }
          true
        }
        if (status != STATUS_OK) throw InferenceException(errorCode(status), e.lastError)
        modelInfoMap(e)
      }
    }

    AsyncFunction("unloadModel") Coroutine { ->
      engine?.cancel()
      withContext(dispatcher) { engine?.unload() }
    }

    AsyncFunction("generate") Coroutine { requestId: String, messages: List<MessageRecord>, options: GenerateOptions ->
      withContext(dispatcher) {
        val e = engine()
        val stats = DoubleArray(8)
        val status = e.generate(
          messages.map { it.role },
          messages.map { it.content },
          options.maxTokens,
          options.topK,
          options.seed,
          floatArrayOf(options.temperature, options.topP, options.minP, options.repeatPenalty),
          { utf8 ->
            sendEvent("onToken", mapOf("requestId" to requestId, "text" to String(utf8, Charsets.UTF_8)))
            true
          },
          stats
        )
        if (status != STATUS_OK) throw InferenceException(errorCode(status), e.lastError)
        mapOf(
          "promptTokens" to stats[0].toInt(),
          "cachedTokens" to stats[1].toInt(),
          "generatedTokens" to stats[2].toInt(),
          "droppedMessages" to stats[3].toInt(),
          "promptMs" to stats[4],
          "firstTokenMs" to stats[5],
          "generationMs" to stats[6],
          "stopReason" to STOP_REASONS.getOrElse(stats[7].toInt()) { "end" }
        )
      }
    }

    // Safe from any thread; takes effect within one token.
    Function("cancel") { engine?.cancel() }

    OnDestroy {
      engine?.cancel()
      worker.execute {
        engine?.destroy()
        engine = null
      }
      worker.shutdown()
    }
  }

  companion object {
    private const val STATUS_OK = 0
    private val STOP_REASONS = listOf("end", "max_tokens", "cancelled", "context_full")

    private fun errorCode(status: Int): String = when (status) {
      1 -> "ERR_INVALID_ARGUMENT"
      2 -> "ERR_MODEL_LOAD"
      3 -> "ERR_NO_MODEL"
      4 -> "ERR_PROMPT"
      5 -> "ERR_CONTEXT_FULL"
      6 -> "ERR_INFERENCE"
      7 -> "ERR_CANCELLED"
      else -> "ERR_UNKNOWN"
    }
  }
}

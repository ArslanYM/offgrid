package ai.offgrid.inference

/** Kotlin face of the C++ engine. One instance owns one native engine. */
internal class NativeEngine {
  fun interface ProgressListener {
    /** Return false to cancel loading. */
    fun onProgress(progress: Float): Boolean
  }

  fun interface TokenListener {
    /** Receives UTF-8 bytes of one or more complete characters. Return false to stop. */
    fun onToken(utf8: ByteArray): Boolean
  }

  private var handle: Long = nativeCreate()

  val isLoaded: Boolean get() = handle != 0L && nativeIsLoaded(handle)
  val lastError: String get() = String(nativeLastError(handle), Charsets.UTF_8)
  val backendVersion: String get() = String(nativeBackendVersion(), Charsets.UTF_8)

  fun load(path: String, contextSize: Int, threads: Int, gpuLayers: Int, listener: ProgressListener?): Int =
    nativeLoad(handle, path.toByteArray(Charsets.UTF_8), contextSize, threads, gpuLayers, true, listener)

  fun unload() = nativeUnload(handle)

  fun cancel() = nativeCancel(handle)

  /** Returns the model description and fills [numbers] (6 values), or null if nothing is loaded. */
  fun modelInfo(numbers: DoubleArray): String? =
    nativeModelInfo(handle, numbers)?.let { String(it, Charsets.UTF_8) }

  fun generate(
    roles: List<String>,
    contents: List<String>,
    maxTokens: Int,
    topK: Int,
    seed: Int,
    sampling: FloatArray,
    listener: TokenListener,
    statsOut: DoubleArray
  ): Int = nativeGenerate(
    handle,
    roles.map { it.toByteArray(Charsets.UTF_8) }.toTypedArray(),
    contents.map { it.toByteArray(Charsets.UTF_8) }.toTypedArray(),
    maxTokens, topK, seed, sampling, listener, statsOut
  )

  fun destroy() {
    if (handle != 0L) {
      nativeDestroy(handle)
      handle = 0L
    }
  }

  private external fun nativeCreate(): Long
  private external fun nativeDestroy(handle: Long)
  private external fun nativeLoad(handle: Long, path: ByteArray, contextSize: Int, threads: Int, gpuLayers: Int, useMmap: Boolean, listener: ProgressListener?): Int
  private external fun nativeUnload(handle: Long)
  private external fun nativeIsLoaded(handle: Long): Boolean
  private external fun nativeModelInfo(handle: Long, numbers: DoubleArray): ByteArray?
  private external fun nativeGenerate(handle: Long, roles: Array<ByteArray>, contents: Array<ByteArray>, maxTokens: Int, topK: Int, seed: Int, sampling: FloatArray, listener: TokenListener, statsOut: DoubleArray): Int
  private external fun nativeCancel(handle: Long)
  private external fun nativeLastError(handle: Long): ByteArray
  private external fun nativeBackendVersion(): ByteArray

  companion object {
    init {
      System.loadLibrary("offgrid_inference_jni")
    }
  }
}

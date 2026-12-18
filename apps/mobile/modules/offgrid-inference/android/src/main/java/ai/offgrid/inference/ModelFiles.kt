package ai.offgrid.inference

import java.io.File
import java.io.FileInputStream
import java.io.FileOutputStream
import java.io.IOException
import java.io.InputStream
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.atomic.AtomicBoolean

class ModelFileException(val code: String, message: String) : IOException(message)

/**
 * Model files on disk: downloading, verifying, importing and deleting.
 *
 * This is the only code in OFFGRID that opens a network connection, and it
 * does so only to fetch a file the user asked for.
 */
internal object ModelFiles {
  private const val BUFFER = 256 * 1024
  private val cancelled = ConcurrentHashMap<String, AtomicBoolean>()

  private val SAFE_NAME = Regex("^[A-Za-z0-9][A-Za-z0-9._-]{0,200}\\.gguf$", RegexOption.IGNORE_CASE)

  fun requireSafeName(name: String): String {
    if (!SAFE_NAME.matches(name)) throw ModelFileException("ERR_INVALID_ARGUMENT", "\"$name\" is not a valid model file name.")
    return name
  }

  fun cancel(filename: String) {
    cancelled[filename]?.set(true)
  }

  /**
   * Downloads [url] to [directory]/[filename], resuming a partial download if
   * one exists, and verifies it against [sha256] before it becomes visible.
   * [onProgress] receives (bytes so far, total bytes or -1).
   */
  fun download(url: String, directory: File, filename: String, sha256: String?, onProgress: (Long, Long) -> Unit): File {
    requireSafeName(filename)
    if (!url.startsWith("https://")) throw ModelFileException("ERR_INVALID_ARGUMENT", "Models are only downloaded over HTTPS.")
    directory.mkdirs()
    val target = File(directory, filename)
    val part = File(directory, "$filename.part")
    val flag = AtomicBoolean(false)
    if (cancelled.putIfAbsent(filename, flag) != null) {
      throw ModelFileException("ERR_BUSY", "$filename is already being downloaded.")
    }

    try {
      val digest = MessageDigest.getInstance("SHA-256")
      var received = if (part.exists()) part.length() else 0L

      var connection = open(url, received)
      if (received > 0 && connection.responseCode == HttpURLConnection.HTTP_OK) {
        // The server ignored the range request; start again from the beginning.
        received = 0
        part.delete()
      } else if (connection.responseCode == 416) {
        // The partial file is not a prefix of what the server has. Start again.
        connection.disconnect()
        received = 0
        part.delete()
        connection = open(url, 0)
      }
      val status = connection.responseCode
      if (status != HttpURLConnection.HTTP_OK && status != HttpURLConnection.HTTP_PARTIAL) {
        connection.disconnect()
        throw ModelFileException("ERR_DOWNLOAD", "The server answered with status $status.")
      }

      val remaining = connection.contentLengthLong
      val total = if (remaining >= 0) received + remaining else -1L
      if (remaining > 0 && directory.usableSpace < remaining + 64L * 1024 * 1024) {
        connection.disconnect()
        throw ModelFileException("ERR_NO_SPACE", "There is not enough free storage for this model.")
      }

      // A resumed download still has to be hashed from its first byte.
      if (received > 0) {
        FileInputStream(part).use { input ->
          val buffer = ByteArray(BUFFER)
          while (true) {
            val n = input.read(buffer)
            if (n < 0) break
            digest.update(buffer, 0, n)
            if (flag.get()) throw ModelFileException("ERR_CANCELLED", "The download was cancelled.")
          }
        }
      }

      onProgress(received, total)
      try {
        connection.inputStream.use { input ->
          FileOutputStream(part, received > 0).use { output ->
            val buffer = ByteArray(BUFFER)
            var lastReport = System.nanoTime()
            while (true) {
              if (flag.get()) throw ModelFileException("ERR_CANCELLED", "The download was cancelled.")
              val n = input.read(buffer)
              if (n < 0) break
              output.write(buffer, 0, n)
              digest.update(buffer, 0, n)
              received += n
              val now = System.nanoTime()
              if (now - lastReport > 250_000_000L) {
                lastReport = now
                onProgress(received, total)
              }
            }
            output.fd.sync()
          }
        }
      } finally {
        connection.disconnect()
      }

      if (total >= 0 && received != total) {
        throw ModelFileException("ERR_DOWNLOAD", "The connection closed before the download finished. Start it again to resume.")
      }
      if (sha256 != null) {
        val actual = digest.digest().joinToString("") { "%02x".format(it) }
        if (!actual.equals(sha256, ignoreCase = true)) {
          part.delete()
          throw ModelFileException("ERR_CHECKSUM", "The downloaded file does not match its published checksum and was deleted.")
        }
      }
      if (target.exists()) target.delete()
      if (!part.renameTo(target)) throw ModelFileException("ERR_DOWNLOAD", "The downloaded file could not be saved.")
      onProgress(received, received)
      return target
    } catch (e: ModelFileException) {
      throw e
    } catch (e: IOException) {
      // The partial file is kept so the download can resume.
      throw ModelFileException("ERR_DOWNLOAD", e.message ?: "The download failed. Check the connection and try again to resume.")
    } finally {
      cancelled.remove(filename)
    }
  }

  private fun open(url: String, from: Long): HttpURLConnection {
    val connection = URL(url).openConnection() as HttpURLConnection
    connection.connectTimeout = 20_000
    connection.readTimeout = 30_000
    connection.instanceFollowRedirects = true
    // Identify as a generic client: no device, app-version or user information is sent.
    connection.setRequestProperty("User-Agent", "offgrid")
    connection.setRequestProperty("Accept-Encoding", "identity")
    if (from > 0) connection.setRequestProperty("Range", "bytes=$from-")
    connection.connect()
    return connection
  }

  /** Moves a file the user picked into the models folder. */
  fun import(source: File, directory: File, filename: String): File {
    requireSafeName(filename)
    if (!source.isFile) throw ModelFileException("ERR_INVALID_ARGUMENT", "The selected file could not be read.")
    directory.mkdirs()
    val target = File(directory, filename)
    if (target.exists()) throw ModelFileException("ERR_EXISTS", "A model named $filename is already on this device.")
    if (source.renameTo(target)) return target
    // Different storage volume: copy, then remove the original.
    if (directory.usableSpace < source.length() + 64L * 1024 * 1024) {
      throw ModelFileException("ERR_NO_SPACE", "There is not enough free storage for this model.")
    }
    val part = File(directory, "$filename.part")
    try {
      source.inputStream().use { input -> part.outputStream().use { output -> input.copyTo(output, BUFFER) } }
      if (!part.renameTo(target)) throw ModelFileException("ERR_IMPORT", "The model could not be saved.")
    } finally {
      part.delete()
    }
    source.delete()
    return target
  }

  /**
   * Copies a model the user picked in the system file picker into the models
   * folder. The stream must start with the GGUF signature; anything else is
   * refused before it takes up storage. [size] is -1 when the picker does not
   * report one. [onProgress] receives (bytes so far, total bytes or -1).
   */
  fun importStream(input: InputStream, size: Long, directory: File, filename: String, onProgress: (Long, Long) -> Unit): File {
    requireSafeName(filename)
    directory.mkdirs()
    val target = File(directory, filename)
    if (target.exists()) throw ModelFileException("ERR_EXISTS", "A model named $filename is already on this device.")
    if (size > 0 && directory.usableSpace < size + 64L * 1024 * 1024) {
      throw ModelFileException("ERR_NO_SPACE", "There is not enough free storage for this model.")
    }
    val flag = AtomicBoolean(false)
    if (cancelled.putIfAbsent(filename, flag) != null) {
      throw ModelFileException("ERR_BUSY", "$filename is already being copied.")
    }
    // Not ".part": that suffix marks a download that can be resumed, and a copy cannot.
    val temporary = File(directory, "$filename.importing")
    try {
      val buffer = ByteArray(BUFFER)
      var copied = 0L
      FileOutputStream(temporary).use { output ->
        var lastReport = System.nanoTime()
        while (true) {
          if (flag.get()) throw ModelFileException("ERR_CANCELLED", "The import was cancelled.")
          val n = input.read(buffer)
          if (n < 0) break
          if (copied < GGUF_MAGIC.size) {
            // The first read of a real file always covers the four signature bytes.
            val signed = n >= GGUF_MAGIC.size && GGUF_MAGIC.indices.all { buffer[it] == GGUF_MAGIC[it] }
            if (copied != 0L || !signed) {
              throw ModelFileException("ERR_NOT_GGUF", "That file is not a GGUF model. OFFGRID runs models in the GGUF format.")
            }
          }
          output.write(buffer, 0, n)
          copied += n
          val now = System.nanoTime()
          if (now - lastReport > 250_000_000L) {
            lastReport = now
            onProgress(copied, size)
          }
        }
        output.fd.sync()
      }
      if (copied < GGUF_MAGIC.size) throw ModelFileException("ERR_NOT_GGUF", "That file is empty.")
      if (!temporary.renameTo(target)) throw ModelFileException("ERR_IMPORT", "The model could not be saved.")
      onProgress(copied, copied)
      return target
    } catch (e: ModelFileException) {
      throw e
    } catch (e: IOException) {
      throw ModelFileException("ERR_IMPORT", e.message ?: "The file could not be copied.")
    } finally {
      temporary.delete()
      cancelled.remove(filename)
    }
  }

  private val GGUF_MAGIC = byteArrayOf('G'.code.toByte(), 'G'.code.toByte(), 'U'.code.toByte(), 'F'.code.toByte())

  /** Deletes a model file, and any partial download of it. Only files inside [directories] can be deleted. */
  fun delete(path: String, directories: List<File>): Boolean {
    val file = File(path).canonicalFile
    val allowed = directories.any { file.parentFile == it.canonicalFile }
    if (!allowed || !file.name.endsWith(".gguf", ignoreCase = true)) {
      throw ModelFileException("ERR_INVALID_ARGUMENT", "Only model files in OFFGRID's models folder can be deleted.")
    }
    File(file.parentFile, "${file.name}.part").delete()
    return file.delete()
  }

  /** Bytes already downloaded for each unfinished download, by file name. */
  fun partials(directories: List<File>): Map<String, Long> =
    directories.flatMap { it.listFiles { f -> f.isFile && f.name.endsWith(".gguf.part", ignoreCase = true) }.orEmpty().toList() }
      .associate { it.name.removeSuffix(".part") to it.length() }
}

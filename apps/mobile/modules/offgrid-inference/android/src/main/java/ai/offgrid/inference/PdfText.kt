package ai.offgrid.inference

import android.content.Context
import android.net.Uri
import com.tom_roush.pdfbox.android.PDFBoxResourceLoader
import com.tom_roush.pdfbox.pdmodel.PDDocument
import com.tom_roush.pdfbox.pdmodel.encryption.InvalidPasswordException
import com.tom_roush.pdfbox.text.PDFTextStripper
import java.io.File
import java.io.IOException
import java.io.InputStream

class PdfTextException(val code: String, message: String) : IOException(message)

/** Text extraction from PDF files for the library, using PdfBox-Android. */
internal object PdfText {
  /** A document longer than this is refused rather than held in memory page by page. */
  private const val MAX_PAGES = 2000

  @Volatile private var ready = false

  /** The text of every page, in order. Pages without text come back as empty strings. */
  fun pages(context: Context, uri: Uri): List<String> {
    if (!ready) {
      // Loads the glyph tables PdfBox needs from the app's assets. Safe to call more than once.
      PDFBoxResourceLoader.init(context.applicationContext)
      ready = true
    }
    val input: InputStream = try {
      if (uri.scheme == "file" || uri.scheme == null) File(uri.path ?: "").inputStream()
      else context.contentResolver.openInputStream(uri)
    } catch (e: Exception) {
      null
    } ?: throw PdfTextException("ERR_PDF", "The PDF could not be opened.")

    try {
      input.use {
        PDDocument.load(it).use { document ->
          if (document.isEncrypted) {
            throw PdfTextException("ERR_PDF_LOCKED", "This PDF is protected with a password and cannot be read.")
          }
          val count = document.numberOfPages
          if (count > MAX_PAGES) {
            throw PdfTextException("ERR_PDF", "This PDF has $count pages, which is more than the library can take.")
          }
          val stripper = PDFTextStripper()
          return (1..count).map { page ->
            stripper.startPage = page
            stripper.endPage = page
            stripper.getText(document)
          }
        }
      }
    } catch (e: PdfTextException) {
      throw e
    } catch (e: InvalidPasswordException) {
      throw PdfTextException("ERR_PDF_LOCKED", "This PDF is protected with a password and cannot be read.")
    } catch (e: OutOfMemoryError) {
      throw PdfTextException("ERR_PDF", "This PDF is too large to read on this device.")
    } catch (e: Exception) {
      throw PdfTextException("ERR_PDF", "This file could not be read as a PDF. It may be damaged.")
    }
  }
}

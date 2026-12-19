# The C++ bridge looks these up by name (JNI), so R8 must not rename or remove them.
-keep class ai.offgrid.inference.NativeEngine { native <methods>; }
-keep interface ai.offgrid.inference.NativeEngine$ProgressListener { *; }
-keep interface ai.offgrid.inference.NativeEngine$TokenListener { *; }
-keepclassmembers class * implements ai.offgrid.inference.NativeEngine$ProgressListener { boolean onProgress(float); }
-keepclassmembers class * implements ai.offgrid.inference.NativeEngine$TokenListener { boolean onToken(byte[]); }

# PdfBox-Android (library PDF import) loads fonts and filters by name and refers to optional
# libraries that are not shipped.
-keep class com.tom_roush.pdfbox.** { *; }
-keep class com.tom_roush.fontbox.** { *; }
-dontwarn com.gemalto.jp2.**
-dontwarn org.bouncycastle.**
-dontwarn com.tom_roush.pdfbox.**

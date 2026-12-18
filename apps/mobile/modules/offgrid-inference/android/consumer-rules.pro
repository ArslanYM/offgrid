# The C++ bridge looks these up by name (JNI), so R8 must not rename or remove them.
-keep class ai.offgrid.inference.NativeEngine { native <methods>; }
-keep interface ai.offgrid.inference.NativeEngine$ProgressListener { *; }
-keep interface ai.offgrid.inference.NativeEngine$TokenListener { *; }
-keepclassmembers class * implements ai.offgrid.inference.NativeEngine$ProgressListener { boolean onProgress(float); }
-keepclassmembers class * implements ai.offgrid.inference.NativeEngine$TokenListener { boolean onToken(byte[]); }

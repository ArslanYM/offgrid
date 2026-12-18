// JNI bridge between ai.offgrid.inference.NativeEngine (Kotlin) and the
// OFFGRID engine's C API. It only converts types; all logic is in the engine.
//
// Text crosses the boundary as UTF-8 byte arrays, never as jstring: JNI's
// string functions use "modified UTF-8", which mangles characters outside the
// Basic Multilingual Plane (emoji, some CJK) in both directions.

#include <jni.h>

#include <cstring>
#include <string>
#include <vector>

#include "offgrid/engine.h"

namespace {

og_engine * engine_of(jlong handle) { return reinterpret_cast<og_engine *>(handle); }

std::string to_string(JNIEnv * env, jbyteArray bytes) {
    if (!bytes) return {};
    const jsize len = env->GetArrayLength(bytes);
    std::string out(static_cast<size_t>(len), '\0');
    if (len > 0) env->GetByteArrayRegion(bytes, 0, len, reinterpret_cast<jbyte *>(&out[0]));
    return out;
}

jbyteArray to_bytes(JNIEnv * env, const char * text, size_t len) {
    jbyteArray out = env->NewByteArray(static_cast<jsize>(len));
    if (out && len > 0) env->SetByteArrayRegion(out, 0, static_cast<jsize>(len), reinterpret_cast<const jbyte *>(text));
    return out;
}

jbyteArray to_bytes(JNIEnv * env, const std::string & text) { return to_bytes(env, text.data(), text.size()); }

// A Kotlin listener plus the method to call on it, for the duration of one native call.
struct Listener {
    JNIEnv * env;
    jobject target;
    jmethodID method;
};

bool on_progress(float progress, void * ud) {
    auto * l = static_cast<Listener *>(ud);
    const jboolean keep_going = l->env->CallBooleanMethod(l->target, l->method, static_cast<jfloat>(progress));
    if (l->env->ExceptionCheck()) return false;
    return keep_going == JNI_TRUE;
}

bool on_token(const char * piece, void * ud) {
    auto * l = static_cast<Listener *>(ud);
    jbyteArray bytes = to_bytes(l->env, piece, strlen(piece));
    const jboolean keep_going = l->env->CallBooleanMethod(l->target, l->method, bytes);
    l->env->DeleteLocalRef(bytes);
    if (l->env->ExceptionCheck()) return false;
    return keep_going == JNI_TRUE;
}

}  // namespace

extern "C" {

JNIEXPORT jlong JNICALL Java_ai_offgrid_inference_NativeEngine_nativeCreate(JNIEnv *, jobject) {
    return reinterpret_cast<jlong>(og_engine_create());
}

JNIEXPORT void JNICALL Java_ai_offgrid_inference_NativeEngine_nativeDestroy(JNIEnv *, jobject, jlong handle) {
    og_engine_destroy(engine_of(handle));
}

JNIEXPORT jint JNICALL Java_ai_offgrid_inference_NativeEngine_nativeLoad(JNIEnv * env, jobject, jlong handle, jbyteArray path,
                                                                         jint n_ctx, jint n_threads, jint n_gpu_layers,
                                                                         jboolean use_mmap, jobject listener) {
    const std::string model_path = to_string(env, path);
    og_load_params params{};
    params.model_path = model_path.c_str();
    params.n_ctx = static_cast<uint32_t>(n_ctx < 0 ? 0 : n_ctx);
    params.n_threads = n_threads;
    params.n_gpu_layers = n_gpu_layers;
    params.use_mmap = use_mmap == JNI_TRUE;

    if (!listener) return og_engine_load(engine_of(handle), &params, nullptr, nullptr);
    const jmethodID method = env->GetMethodID(env->GetObjectClass(listener), "onProgress", "(F)Z");
    if (!method) {
        // The callback could not be found (for example, renamed by a code shrinker). Load without progress.
        env->ExceptionClear();
        return og_engine_load(engine_of(handle), &params, nullptr, nullptr);
    }
    Listener l{env, listener, method};
    return og_engine_load(engine_of(handle), &params, on_progress, &l);
}

JNIEXPORT void JNICALL Java_ai_offgrid_inference_NativeEngine_nativeUnload(JNIEnv *, jobject, jlong handle) {
    og_engine_unload(engine_of(handle));
}

JNIEXPORT jboolean JNICALL Java_ai_offgrid_inference_NativeEngine_nativeIsLoaded(JNIEnv *, jobject, jlong handle) {
    return og_engine_is_loaded(engine_of(handle)) ? JNI_TRUE : JNI_FALSE;
}

// Fills `numbers` with [sizeBytes, nParams, nCtxTrain, nCtx, nThreads, loadMs] and returns the description, or null.
JNIEXPORT jbyteArray JNICALL Java_ai_offgrid_inference_NativeEngine_nativeModelInfo(JNIEnv * env, jobject, jlong handle,
                                                                                    jdoubleArray numbers) {
    og_model_info info{};
    if (!og_engine_model_info(engine_of(handle), &info)) return nullptr;
    const jdouble values[6] = {static_cast<jdouble>(info.size_bytes), static_cast<jdouble>(info.n_params),
                               static_cast<jdouble>(info.n_ctx_train), static_cast<jdouble>(info.n_ctx),
                               static_cast<jdouble>(info.n_threads), info.load_ms};
    env->SetDoubleArrayRegion(numbers, 0, 6, values);
    return to_bytes(env, info.description, strlen(info.description));
}

// `sampling` is [temperature, topP, minP, repeatPenalty]. Fills `stats` with
// [promptTokens, cachedTokens, generatedTokens, droppedMessages, promptMs, firstTokenMs, generationMs, stopReason].
JNIEXPORT jint JNICALL Java_ai_offgrid_inference_NativeEngine_nativeGenerate(JNIEnv * env, jobject, jlong handle,
                                                                             jobjectArray roles, jobjectArray contents,
                                                                             jint max_tokens, jint top_k, jint seed,
                                                                             jfloatArray sampling, jobject listener,
                                                                             jdoubleArray stats_out) {
    const jsize n = env->GetArrayLength(roles);
    std::vector<std::string> role_storage, content_storage;
    role_storage.reserve(static_cast<size_t>(n));
    content_storage.reserve(static_cast<size_t>(n));
    for (jsize i = 0; i < n; ++i) {
        auto role = static_cast<jbyteArray>(env->GetObjectArrayElement(roles, i));
        auto content = static_cast<jbyteArray>(env->GetObjectArrayElement(contents, i));
        role_storage.push_back(to_string(env, role));
        content_storage.push_back(to_string(env, content));
        env->DeleteLocalRef(role);
        env->DeleteLocalRef(content);
    }
    std::vector<og_message> messages;
    messages.reserve(static_cast<size_t>(n));
    for (jsize i = 0; i < n; ++i) messages.push_back({role_storage[i].c_str(), content_storage[i].c_str()});

    jfloat s[4];
    env->GetFloatArrayRegion(sampling, 0, 4, s);
    og_generate_params params = og_generate_default_params();
    params.max_tokens = max_tokens;
    params.top_k = top_k;
    params.seed = static_cast<uint32_t>(seed);
    params.temperature = s[0];
    params.top_p = s[1];
    params.min_p = s[2];
    params.repeat_penalty = s[3];

    Listener l{env, listener, env->GetMethodID(env->GetObjectClass(listener), "onToken", "([B)Z")};
    og_stats stats{};
    const og_status status = og_engine_generate(engine_of(handle), messages.data(), messages.size(), &params, on_token, &l, &stats);

    const jdouble values[8] = {static_cast<jdouble>(stats.prompt_tokens),    static_cast<jdouble>(stats.cached_tokens),
                               static_cast<jdouble>(stats.generated_tokens), static_cast<jdouble>(stats.dropped_messages),
                               stats.prompt_ms,                              stats.first_token_ms,
                               stats.generation_ms,                          static_cast<jdouble>(stats.stop_reason)};
    env->SetDoubleArrayRegion(stats_out, 0, 8, values);
    return status;
}

JNIEXPORT void JNICALL Java_ai_offgrid_inference_NativeEngine_nativeCancel(JNIEnv *, jobject, jlong handle) {
    og_engine_cancel(engine_of(handle));
}

JNIEXPORT jbyteArray JNICALL Java_ai_offgrid_inference_NativeEngine_nativeLastError(JNIEnv * env, jobject, jlong handle) {
    return to_bytes(env, std::string(og_engine_last_error(engine_of(handle))));
}

JNIEXPORT jbyteArray JNICALL Java_ai_offgrid_inference_NativeEngine_nativeBackendVersion(JNIEnv * env, jobject) {
    return to_bytes(env, std::string(og_engine_backend_version()));
}

}  // extern "C"

// OFFGRID inference engine — implementation over llama.cpp.
//
// This is the only file that includes llama.h. See include/offgrid/engine.h
// for the contract.

#include "offgrid/engine.h"

#include "llama.h"
#include "ggml-cpu.h"
#include "utf8.h"

#include <cstdlib>
#include <algorithm>
#include <atomic>
#include <chrono>
#include <cstdio>
#include <cstring>
#include <mutex>
#include <string>
#include <thread>
#include <vector>

#ifdef __ANDROID__
#include <android/log.h>
#endif

#ifndef OFFGRID_LLAMA_VERSION
#define OFFGRID_LLAMA_VERSION "unknown"
#endif

namespace {

using Clock = std::chrono::steady_clock;

double ms_since(Clock::time_point start) {
    return std::chrono::duration<double, std::milli>(Clock::now() - start).count();
}

void log_callback(enum ggml_log_level level, const char * text, void *) {
#ifndef __ANDROID__
    // OFFGRID_VERBOSE=1 prints llama.cpp's full log on desktop hosts, for debugging memory and load issues.
    static const bool verbose = std::getenv("OFFGRID_VERBOSE") != nullptr;
    if (verbose) { fputs(text, stderr); return; }
#endif
    if (level < GGML_LOG_LEVEL_WARN) return;
#ifdef __ANDROID__
    __android_log_print(level >= GGML_LOG_LEVEL_ERROR ? ANDROID_LOG_ERROR : ANDROID_LOG_WARN, "offgrid-engine", "%s", text);
#else
    if (level >= GGML_LOG_LEVEL_ERROR) fputs(text, stderr);
#endif
}

void ensure_backend() {
    static std::once_flag once;
    std::call_once(once, [] {
        llama_log_set(log_callback, nullptr);
        llama_backend_init();
    });
}

// Phones mix fast and slow cores; using every core is slower than using the fast ones.
int32_t default_threads() {
    const unsigned cores = std::thread::hardware_concurrency();
    if (cores == 0) return 4;
    return static_cast<int32_t>(std::clamp(cores / 2, 2u, 6u));
}

}  // namespace

struct og_engine {
    std::mutex work;                 // serialises load / generate / unload
    llama_model * model = nullptr;
    llama_context * ctx = nullptr;
    llama_batch_ext * batch = nullptr;
    // Worker threads kept for the life of the model. Without a pool, ggml starts and joins a fresh set of
    // threads for every token, and on phones new threads begin on slow cores at a low clock speed.
    ggml_threadpool * threadpool = nullptr;
    const llama_vocab * vocab = nullptr;
    uint32_t n_batch = 0;

    // Tokens currently held in the context's memory for sequence 0, in order.
    std::vector<llama_token> cache;

    std::atomic<bool> cancel{false};
    std::atomic<bool> loaded{false};
    og_model_info info{};
    std::string last_error;

    og_progress_callback on_progress = nullptr;
    void * progress_user = nullptr;
};

namespace {

og_status fail(og_engine * e, og_status status, std::string message) {
    e->last_error = std::move(message);
    return status;
}

void unload_locked(og_engine * e) {
    e->loaded = false;
    if (e->batch) llama_batch_ext_free(e->batch);
    if (e->ctx) llama_free(e->ctx);
    if (e->threadpool) ggml_threadpool_free(e->threadpool);
    e->threadpool = nullptr;
    if (e->model) llama_model_free(e->model);
    e->batch = nullptr;
    e->ctx = nullptr;
    e->model = nullptr;
    e->vocab = nullptr;
    e->cache.clear();
    e->info = og_model_info{};
}

// Drops everything from position `keep` onwards, in memory and in the cache.
void truncate_memory(og_engine * e, size_t keep) {
    llama_memory_t mem = llama_get_memory(e->ctx);
    if (keep == 0 || !llama_memory_seq_rm(mem, 0, static_cast<llama_pos>(keep), -1)) {
        llama_memory_clear(mem, true);
        keep = 0;
    }
    e->cache.resize(keep);
}

// Decodes `tokens` at the end of the cache. Requests logits for the last token when asked.
// Returns llama_process's result (0 = ok).
int decode(og_engine * e, const llama_token * tokens, size_t n, bool want_logits) {
    llama_batch_ext_clear(e->batch);
    const llama_pos pos0 = static_cast<llama_pos>(e->cache.size());
    for (size_t i = 0; i < n; ++i) {
        const int32_t idx = llama_batch_ext_add_token(e->batch, 0, tokens[i]);
        if (idx < 0) return -100 + idx;
        const llama_pos pos = pos0 + static_cast<llama_pos>(i);
        llama_batch_ext_set_pos(e->batch, idx, &pos);
    }
    if (want_logits) llama_batch_ext_set_output_logits(e->batch, static_cast<int32_t>(n) - 1, true);
    const int ret = llama_process(e->ctx, LLAMA_PROCESS_TYPE_DECODE, e->batch);
    if (ret == 0) e->cache.insert(e->cache.end(), tokens, tokens + n);
    return ret;
}

bool format_prompt(og_engine * e, const og_message * messages, size_t n, std::string & out) {
    std::vector<llama_chat_message> chat;
    chat.reserve(n);
    size_t chars = 0;
    for (size_t i = 0; i < n; ++i) {
        chat.push_back({messages[i].role, messages[i].content});
        chars += strlen(messages[i].role) + strlen(messages[i].content);
    }
    // llama.cpp falls back to ChatML when the model carries no template.
    const char * tmpl = llama_model_chat_template(e->model, nullptr);
    std::vector<char> buf(chars * 2 + 256);
    int32_t len = llama_chat_apply_template(tmpl, chat.data(), chat.size(), true, buf.data(), static_cast<int32_t>(buf.size()));
    if (len > static_cast<int32_t>(buf.size())) {
        buf.resize(static_cast<size_t>(len) + 1);
        len = llama_chat_apply_template(tmpl, chat.data(), chat.size(), true, buf.data(), static_cast<int32_t>(buf.size()));
    }
    if (len < 0) return false;
    out.assign(buf.data(), static_cast<size_t>(len));
    return true;
}

bool tokenize(og_engine * e, const std::string & text, std::vector<llama_token> & out) {
    const int32_t needed = -llama_tokenize(e->vocab, text.c_str(), static_cast<int32_t>(text.size()), nullptr, 0, true, true);
    if (needed <= 0) return false;
    out.resize(static_cast<size_t>(needed));
    return llama_tokenize(e->vocab, text.c_str(), static_cast<int32_t>(text.size()), out.data(), needed, true, true) == needed;
}

llama_sampler * make_sampler(og_engine * e, const og_generate_params & p) {
    llama_sampler * chain = llama_sampler_chain_init(llama_sampler_chain_default_params());
    if (p.temperature <= 0.0f) {
        llama_sampler_chain_add(chain, llama_sampler_init_greedy());
        return chain;
    }
    if (p.top_k > 0) llama_sampler_chain_add(chain, llama_sampler_init_top_k(p.top_k));
    if (p.repeat_penalty > 0.0f && p.repeat_penalty != 1.0f) {
        llama_sampler_chain_add(chain, llama_sampler_init_penalties(llama_vocab_n_tokens(e->vocab), 64, p.repeat_penalty, 0.0f, 0.0f));
    }
    if (p.top_p > 0.0f && p.top_p < 1.0f) llama_sampler_chain_add(chain, llama_sampler_init_top_p(p.top_p, 1));
    if (p.min_p > 0.0f) llama_sampler_chain_add(chain, llama_sampler_init_min_p(p.min_p, 1));
    llama_sampler_chain_add(chain, llama_sampler_init_temp(p.temperature));
    llama_sampler_chain_add(chain, llama_sampler_init_dist(p.seed));
    return chain;
}

}  // namespace

extern "C" {

og_engine * og_engine_create(void) {
    ensure_backend();
    return new og_engine();
}

void og_engine_destroy(og_engine * e) {
    if (!e) return;
    e->cancel = true;
    {
        std::lock_guard<std::mutex> lock(e->work);
        unload_locked(e);
    }
    delete e;
}

og_generate_params og_generate_default_params(void) {
    og_generate_params p;
    p.max_tokens = 0;
    p.temperature = 0.7f;
    p.top_p = 0.9f;
    p.top_k = 40;
    p.min_p = 0.05f;
    p.repeat_penalty = 1.05f;
    p.seed = LLAMA_DEFAULT_SEED;
    return p;
}

og_status og_engine_load(og_engine * e, const og_load_params * params, og_progress_callback on_progress, void * user_data) {
    if (!e || !params || !params->model_path || !*params->model_path) {
        return e ? fail(e, OG_ERROR_INVALID_ARGUMENT, "A model path is required.") : OG_ERROR_INVALID_ARGUMENT;
    }
    std::lock_guard<std::mutex> lock(e->work);
    unload_locked(e);
    e->cancel = false;
    e->last_error.clear();
    const auto started = Clock::now();

    llama_model_params mp = llama_model_default_params();
    mp.n_gpu_layers = params->n_gpu_layers;
    mp.load_mode = params->use_mmap ? LLAMA_LOAD_MODE_MMAP : LLAMA_LOAD_MODE_NONE;
    e->on_progress = on_progress;
    e->progress_user = user_data;
    mp.progress_callback_user_data = e;
    mp.progress_callback = [](float progress, void * ud) -> bool {
        auto * self = static_cast<og_engine *>(ud);
        if (self->cancel.load()) return false;
        return self->on_progress ? self->on_progress(progress, self->progress_user) : true;
    };

    e->model = llama_model_load_from_file(params->model_path, mp);
    e->on_progress = nullptr;
    if (!e->model) {
        const bool cancelled = e->cancel.exchange(false);
        return cancelled ? fail(e, OG_ERROR_CANCELLED, "Loading was cancelled.")
                         : fail(e, OG_ERROR_MODEL_LOAD, std::string("Could not load the model file: ") + params->model_path);
    }
    e->vocab = llama_model_get_vocab(e->model);

    const int32_t n_ctx_train = llama_model_n_ctx_train(e->model);
    uint32_t n_ctx = params->n_ctx ? params->n_ctx : 4096;
    if (n_ctx_train > 0) n_ctx = std::min(n_ctx, static_cast<uint32_t>(n_ctx_train));
    const int32_t n_threads = params->n_threads > 0 ? params->n_threads : default_threads();

    llama_context_params cp = llama_context_default_params();
    cp.n_ctx = n_ctx;
    cp.n_batch = std::min<uint32_t>(n_ctx, 512);
    cp.n_ubatch = std::min<uint32_t>(cp.n_batch, 256);
    // Only the last token of a decode call ever asks for logits. Without this llama.cpp reserves
    // logit buffers for a whole batch (n_batch x vocabulary floats), which costs hundreds of MB.
    cp.n_outputs_max = 1;
    cp.n_threads = n_threads;
    cp.n_threads_batch = n_threads;
    cp.abort_callback_data = e;
    cp.abort_callback = [](void * ud) -> bool { return static_cast<og_engine *>(ud)->cancel.load(); };

    e->ctx = llama_init_from_model(e->model, cp);
    if (!e->ctx) {
        unload_locked(e);
        return fail(e, OG_ERROR_MODEL_LOAD, "Could not create an inference context. The device may not have enough free memory for this model.");
    }
    if (n_threads > 1) {
        ggml_threadpool_params tp = ggml_threadpool_params_default(n_threads);
        // Start asleep; the pool is woken for each reply and put back to sleep after it, so an idle
        // model costs no processor time.
        tp.paused = true;
        e->threadpool = ggml_threadpool_new(&tp);
        if (e->threadpool) llama_attach_threadpool(e->ctx, e->threadpool, e->threadpool);
    }
    e->batch = llama_batch_ext_init(e->ctx);
    e->n_batch = llama_n_batch(e->ctx);

    og_model_info info{};
    llama_model_desc(e->model, info.description, sizeof(info.description));
    info.size_bytes = llama_model_size(e->model);
    info.n_params = llama_model_n_params(e->model);
    info.n_ctx_train = n_ctx_train;
    info.n_ctx = llama_n_ctx(e->ctx);
    info.n_threads = n_threads;
    info.load_ms = ms_since(started);
    e->info = info;
    e->loaded = true;
    return OG_OK;
}

void og_engine_unload(og_engine * e) {
    if (!e) return;
    e->cancel = true;
    std::lock_guard<std::mutex> lock(e->work);
    unload_locked(e);
    e->cancel = false;
}

bool og_engine_is_loaded(const og_engine * e) { return e && e->loaded.load(); }

bool og_engine_model_info(const og_engine * e, og_model_info * out) {
    if (!e || !out || !e->loaded.load()) return false;
    *out = e->info;
    return true;
}

og_status og_engine_generate(og_engine * e, const og_message * messages, size_t n_messages, const og_generate_params * params,
                             og_token_callback on_token, void * user_data, og_stats * out_stats) {
    if (!e) return OG_ERROR_INVALID_ARGUMENT;
    if (!messages || n_messages == 0) return fail(e, OG_ERROR_INVALID_ARGUMENT, "At least one message is required.");
    for (size_t i = 0; i < n_messages; ++i) {
        if (!messages[i].role || !messages[i].content) return fail(e, OG_ERROR_INVALID_ARGUMENT, "Messages need a role and content.");
    }

    std::lock_guard<std::mutex> lock(e->work);
    if (!e->ctx) return fail(e, OG_ERROR_NO_MODEL, "No model is loaded.");
    e->cancel = false;
    e->last_error.clear();

    // Wake the worker threads for this reply only; every way out of this function puts them back to sleep.
    struct PoolAwake {
        ggml_threadpool * pool;
        explicit PoolAwake(ggml_threadpool * p) : pool(p) { if (pool) ggml_threadpool_resume(pool); }
        ~PoolAwake() { if (pool) ggml_threadpool_pause(pool); }
    } awake{e->threadpool};

    const og_generate_params p = params ? *params : og_generate_default_params();
    const auto started = Clock::now();
    og_stats stats{};
    const size_t n_ctx = llama_n_ctx(e->ctx);

    // --- Fit the conversation into the context window -----------------------------------------
    // Leave room for the reply. Older turns are dropped first; system messages are kept.
    const size_t reserve = std::max<size_t>(64, std::min<size_t>(p.max_tokens > 0 ? static_cast<size_t>(p.max_tokens) : 1024, n_ctx / 2));
    size_t n_system = 0;
    while (n_system < n_messages && strcmp(messages[n_system].role, "system") == 0) ++n_system;

    std::vector<llama_token> prompt;
    size_t first = n_system;  // index of the first non-system message that is kept
    for (;;) {
        std::vector<og_message> kept(messages, messages + n_system);
        kept.insert(kept.end(), messages + first, messages + n_messages);
        std::string text;
        if (!format_prompt(e, kept.data(), kept.size(), text)) return fail(e, OG_ERROR_PROMPT, "The model's chat template could not be applied.");
        if (!tokenize(e, text, prompt)) return fail(e, OG_ERROR_PROMPT, "The prompt could not be tokenised.");
        if (prompt.size() + reserve <= n_ctx) break;
        if (first + 1 >= n_messages) {
            return fail(e, OG_ERROR_CONTEXT_FULL, "This message is too long for the model's context window.");
        }
        // Drop the oldest turn, and keep going until the conversation starts with a user message again.
        do { ++first; } while (first + 1 < n_messages && strcmp(messages[first].role, "user") != 0);
    }
    stats.dropped_messages = static_cast<int32_t>(first - n_system);
    stats.prompt_tokens = static_cast<int32_t>(prompt.size());

    // --- Reuse what is already in memory ---------------------------------------------------------
    size_t common = 0;
    while (common < e->cache.size() && common < prompt.size() && e->cache[common] == prompt[common]) ++common;
    // The last prompt token must always be decoded again to produce fresh logits.
    if (common == prompt.size()) --common;
    truncate_memory(e, common);
    common = e->cache.size();
    stats.cached_tokens = static_cast<int32_t>(common);

    // --- Process the rest of the prompt -------------------------------------------------------------
    og_status status = OG_OK;
    bool stopped = false;
    const auto prompt_started = Clock::now();
    for (size_t at = common; at < prompt.size();) {
        if (e->cancel.load()) { stats.stop_reason = OG_STOP_CANCELLED; stopped = true; break; }
        const size_t n = std::min<size_t>(e->n_batch, prompt.size() - at);
        const bool last = at + n == prompt.size();
        const int ret = decode(e, prompt.data() + at, n, last);
        if (ret != 0) {
            // A cancelled or failed chunk may be partly in memory; drop it.
            truncate_memory(e, e->cache.size());
            if (e->cancel.load()) { stats.stop_reason = OG_STOP_CANCELLED; stopped = true; break; }
            status = fail(e, OG_ERROR_INFERENCE, "llama.cpp failed while processing the prompt (code " + std::to_string(ret) + ").");
            stopped = true;
            break;
        }
        at += n;
    }
    stats.prompt_ms = ms_since(prompt_started);

    // --- Generate -----------------------------------------------------------------------------------------
    if (!stopped) {
        llama_sampler * sampler = make_sampler(e, p);
        std::string pending, ready;
        const auto generation_started = Clock::now();
        for (;;) {
            const llama_token token = llama_sampler_sample(sampler, e->ctx, -1);
            if (stats.generated_tokens == 0) stats.first_token_ms = ms_since(started);
            if (llama_vocab_is_eog(e->vocab, token)) { stats.stop_reason = OG_STOP_END_OF_TURN; break; }

            char buf[256];
            const int32_t len = llama_token_to_piece(e->vocab, token, buf, sizeof(buf), 0, false);
            ++stats.generated_tokens;
            if (len > 0) {
                offgrid::utf8_take_complete(pending, buf, static_cast<size_t>(len), ready);
                if (!ready.empty() && on_token && !on_token(ready.c_str(), user_data)) { stats.stop_reason = OG_STOP_CANCELLED; break; }
            }
            if (e->cancel.load()) { stats.stop_reason = OG_STOP_CANCELLED; break; }
            if (p.max_tokens > 0 && stats.generated_tokens >= p.max_tokens) { stats.stop_reason = OG_STOP_MAX_TOKENS; break; }
            if (e->cache.size() + 1 > n_ctx) { stats.stop_reason = OG_STOP_CONTEXT_FULL; break; }

            const int ret = decode(e, &token, 1, true);
            if (ret != 0) {
                truncate_memory(e, e->cache.size());
                if (e->cancel.load()) { stats.stop_reason = OG_STOP_CANCELLED; break; }
                status = fail(e, OG_ERROR_INFERENCE, "llama.cpp failed while generating (code " + std::to_string(ret) + ").");
                break;
            }
        }
        stats.generation_ms = ms_since(generation_started);
        llama_sampler_free(sampler);
    }

    e->cancel = false;
    if (out_stats) *out_stats = stats;
    return status;
}

void og_engine_cancel(og_engine * e) {
    if (e) e->cancel = true;
}

const char * og_engine_last_error(const og_engine * e) { return e ? e->last_error.c_str() : ""; }

const char * og_engine_backend_version(void) { return OFFGRID_LLAMA_VERSION; }

}  // extern "C"

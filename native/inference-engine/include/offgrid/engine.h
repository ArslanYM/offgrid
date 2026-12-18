/*
 * OFFGRID inference engine — public C API.
 *
 * A small, stable surface over llama.cpp. Platform bridges (Android JNI,
 * iOS Objective-C++, desktop) call only these functions, so changes in
 * llama.cpp are absorbed in src/engine.cpp. Nothing here is platform-specific.
 *
 * Threading: an engine may be used from any thread, but og_engine_load,
 * og_engine_generate and og_engine_unload must not run concurrently with
 * each other (calls are serialised internally; a second caller blocks).
 * og_engine_cancel is safe to call from any thread at any time.
 *
 * Strings are UTF-8. Token callbacks always receive complete UTF-8 sequences.
 */
#ifndef OFFGRID_ENGINE_H
#define OFFGRID_ENGINE_H

#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>

#ifdef __cplusplus
extern "C" {
#endif

typedef struct og_engine og_engine;

typedef enum og_status {
    OG_OK = 0,
    OG_ERROR_INVALID_ARGUMENT = 1,
    OG_ERROR_MODEL_LOAD = 2,      /* file missing, unreadable, not a GGUF, or out of memory */
    OG_ERROR_NO_MODEL = 3,        /* generate called with nothing loaded */
    OG_ERROR_PROMPT = 4,          /* chat template or tokenisation failed */
    OG_ERROR_CONTEXT_FULL = 5,    /* the newest message alone does not fit in the context */
    OG_ERROR_INFERENCE = 6,       /* llama.cpp failed while computing */
    OG_ERROR_CANCELLED = 7        /* load was cancelled */
} og_status;

typedef enum og_stop_reason {
    OG_STOP_END_OF_TURN = 0,      /* the model finished its reply */
    OG_STOP_MAX_TOKENS = 1,
    OG_STOP_CANCELLED = 2,        /* og_engine_cancel or the callback returned false */
    OG_STOP_CONTEXT_FULL = 3      /* ran out of context while generating */
} og_stop_reason;

typedef struct og_load_params {
    const char * model_path;
    uint32_t n_ctx;          /* context window in tokens; 0 = 4096 */
    int32_t n_threads;       /* 0 = choose from the number of CPU cores */
    int32_t n_gpu_layers;    /* 0 = CPU only; negative = all layers */
    bool use_mmap;           /* map the file instead of reading it into memory */
} og_load_params;

typedef struct og_model_info {
    char description[128];   /* e.g. "qwen3 596.05M Q8_0" */
    uint64_t size_bytes;     /* size of the tensors */
    uint64_t n_params;
    int32_t n_ctx_train;     /* context length the model was trained with */
    uint32_t n_ctx;          /* context length in use */
    int32_t n_threads;
    double load_ms;
} og_model_info;

typedef struct og_message {
    const char * role;       /* "system", "user" or "assistant" */
    const char * content;
} og_message;

typedef struct og_generate_params {
    int32_t max_tokens;      /* <= 0 = until the model stops or the context fills */
    float temperature;       /* <= 0 = greedy */
    float top_p;             /* 1.0 = off */
    int32_t top_k;           /* 0 = off */
    float min_p;             /* 0 = off */
    float repeat_penalty;    /* 1.0 = off */
    uint32_t seed;           /* 0xFFFFFFFF = random */
} og_generate_params;

typedef struct og_stats {
    int32_t prompt_tokens;     /* tokens in the formatted prompt */
    int32_t cached_tokens;     /* of those, tokens reused from the previous turn */
    int32_t generated_tokens;
    int32_t dropped_messages;  /* oldest messages left out to fit the context */
    double prompt_ms;          /* time to process the uncached part of the prompt */
    double first_token_ms;     /* from the call until the first token was produced */
    double generation_ms;      /* time spent producing tokens */
    og_stop_reason stop_reason;
} og_stats;

/* Return false to stop generation. `piece` is valid only during the call. */
typedef bool (*og_token_callback)(const char * piece, void * user_data);
/* `progress` runs from 0 to 1. Return false to cancel the load. */
typedef bool (*og_progress_callback)(float progress, void * user_data);

og_engine * og_engine_create(void);
void og_engine_destroy(og_engine * engine);

og_generate_params og_generate_default_params(void);

/* Loads a model, replacing any model already loaded. */
og_status og_engine_load(og_engine * engine, const og_load_params * params,
                         og_progress_callback on_progress, void * user_data);
void og_engine_unload(og_engine * engine);
bool og_engine_is_loaded(const og_engine * engine);
/* Returns false if no model is loaded. */
bool og_engine_model_info(const og_engine * engine, og_model_info * out);

/*
 * Generates the assistant's reply to a conversation. Blocks until generation
 * stops; `on_token` is called on the calling thread. The engine keeps the
 * processed conversation in memory, so a follow-up call that extends the same
 * conversation only processes the new messages.
 *
 * If the conversation does not fit in the context window, the oldest
 * non-system messages are left out (reported in og_stats.dropped_messages).
 */
og_status og_engine_generate(og_engine * engine, const og_message * messages, size_t n_messages,
                             const og_generate_params * params,
                             og_token_callback on_token, void * user_data, og_stats * out_stats);

/* Stops a generation in progress. Thread-safe; a no-op when idle. */
void og_engine_cancel(og_engine * engine);

/* Human-readable detail for the last non-OK status. Never NULL. */
const char * og_engine_last_error(const og_engine * engine);

/* Version of the bundled llama.cpp, e.g. "b13467". */
const char * og_engine_backend_version(void);

#ifdef __cplusplus
}
#endif

#endif /* OFFGRID_ENGINE_H */

// End-to-end test of the engine with a real model. No mocks: every check runs
// actual inference. Set OFFGRID_TEST_MODEL to a GGUF file to run it.

#include "offgrid/engine.h"

#include <atomic>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <string>
#include <thread>

static int failures = 0;
#define CHECK(cond) do { if (!(cond)) { std::fprintf(stderr, "FAIL %s:%d: %s\n", __FILE__, __LINE__, #cond); ++failures; } } while (0)

struct Collected {
    std::string text;
    int calls = 0;
    int stop_after = -1;
};

static bool collect(const char * piece, void * ud) {
    auto * c = static_cast<Collected *>(ud);
    c->text += piece;
    ++c->calls;
    return c->stop_after < 0 || c->calls < c->stop_after;
}

static bool valid_utf8(const std::string & s) {
    for (size_t i = 0; i < s.size();) {
        const unsigned char c = static_cast<unsigned char>(s[i]);
        const size_t n = c < 0x80 ? 1 : (c & 0xE0) == 0xC0 ? 2 : (c & 0xF0) == 0xE0 ? 3 : (c & 0xF8) == 0xF0 ? 4 : 0;
        if (n == 0 || i + n > s.size()) return false;
        for (size_t k = 1; k < n; ++k) if ((static_cast<unsigned char>(s[i + k]) & 0xC0) != 0x80) return false;
        i += n;
    }
    return true;
}

int main() {
    const char * model = std::getenv("OFFGRID_TEST_MODEL");
    if (!model || !*model) {
        std::puts("engine: skipped (set OFFGRID_TEST_MODEL to a GGUF file)");
        return 77;
    }

    og_engine * e = og_engine_create();
    og_stats stats{};
    og_message hello[] = {{"user", "Hello"}};

    // Nothing loaded yet.
    CHECK(!og_engine_is_loaded(e));
    CHECK(og_engine_generate(e, hello, 1, nullptr, collect, nullptr, &stats) == OG_ERROR_NO_MODEL);

    // A missing file is reported, not crashed on.
    og_load_params bad{};
    bad.model_path = "/nonexistent/model.gguf";
    CHECK(og_engine_load(e, &bad, nullptr, nullptr) == OG_ERROR_MODEL_LOAD);
    CHECK(std::strlen(og_engine_last_error(e)) > 0);
    CHECK(!og_engine_is_loaded(e));

    // Real load.
    og_load_params lp{};
    lp.model_path = model;
    lp.n_ctx = 2048;
    lp.use_mmap = true;
    float last_progress = -1;
    CHECK(og_engine_load(e, &lp, [](float p, void * ud) { *static_cast<float *>(ud) = p; return true; }, &last_progress) == OG_OK);
    CHECK(og_engine_is_loaded(e));
    CHECK(last_progress >= 0.99f);
    og_model_info info{};
    CHECK(og_engine_model_info(e, &info));
    CHECK(info.n_ctx == 2048);
    CHECK(info.n_params > 0);
    std::printf("model: %s, %.0f MB, loaded in %.0f ms, %d threads, llama.cpp %s\n", info.description,
                info.size_bytes / 1e6, info.load_ms, info.n_threads, og_engine_backend_version());

    // Deterministic generation: greedy decoding of a factual question.
    og_generate_params gp = og_generate_default_params();
    gp.temperature = 0;
    gp.max_tokens = 200;
    og_message q1[] = {{"system", "Answer in one short sentence."}, {"user", "What is the capital of France? /no_think"}};
    Collected first;
    CHECK(og_engine_generate(e, q1, 2, &gp, collect, &first, &stats) == OG_OK);
    std::printf("reply: %s\n", first.text.c_str());
    CHECK(first.text.find("Paris") != std::string::npos);
    CHECK(valid_utf8(first.text));
    CHECK(stats.stop_reason == OG_STOP_END_OF_TURN);
    CHECK(stats.generated_tokens > 0 && stats.prompt_tokens > 0);
    CHECK(stats.cached_tokens == 0);
    CHECK(stats.first_token_ms > 0 && stats.generation_ms > 0);
    std::printf("speed: %d prompt tokens in %.0f ms, %d tokens at %.1f tok/s, first token after %.0f ms\n", stats.prompt_tokens,
                stats.prompt_ms, stats.generated_tokens, stats.generated_tokens / (stats.generation_ms / 1000.0), stats.first_token_ms);

    // Same input, same output.
    Collected again;
    CHECK(og_engine_generate(e, q1, 2, &gp, collect, &again, &stats) == OG_OK);
    CHECK(again.text == first.text);
    CHECK(stats.cached_tokens == stats.prompt_tokens - 1);

    // A follow-up turn reuses the processed conversation and remembers it.
    og_message q2[] = {{"system", "Answer in one short sentence."},
                       {"user", "What is the capital of France? /no_think"},
                       {"assistant", first.text.c_str()},
                       {"user", "Which river runs through that city? /no_think"}};
    Collected followup;
    CHECK(og_engine_generate(e, q2, 4, &gp, collect, &followup, &stats) == OG_OK);
    std::printf("follow-up: %s\n", followup.text.c_str());
    CHECK(followup.text.find("Seine") != std::string::npos);
    CHECK(stats.cached_tokens > 10);

    // max_tokens is honoured.
    gp.max_tokens = 5;
    Collected capped;
    og_message story[] = {{"user", "Write a long story about a lighthouse."}};
    CHECK(og_engine_generate(e, story, 1, &gp, collect, &capped, &stats) == OG_OK);
    CHECK(stats.stop_reason == OG_STOP_MAX_TOKENS);
    CHECK(stats.generated_tokens == 5);

    // Stopping from the callback.
    gp.max_tokens = 0;
    Collected stopped;
    stopped.stop_after = 3;
    CHECK(og_engine_generate(e, story, 1, &gp, collect, &stopped, &stats) == OG_OK);
    CHECK(stats.stop_reason == OG_STOP_CANCELLED);
    CHECK(stopped.calls == 3);

    // Cancelling from another thread.
    Collected cancelled;
    std::atomic<bool> done{false};
    std::thread canceller([&] {
        std::this_thread::sleep_for(std::chrono::milliseconds(400));
        og_engine_cancel(e);
        done = true;
    });
    CHECK(og_engine_generate(e, story, 1, &gp, collect, &cancelled, &stats) == OG_OK);
    canceller.join();
    CHECK(stats.stop_reason == OG_STOP_CANCELLED);
    std::printf("cancelled after %d tokens\n", stats.generated_tokens);

    // The engine still works after a cancel.
    gp.temperature = 0;
    gp.max_tokens = 200;
    Collected after;
    CHECK(og_engine_generate(e, q1, 2, &gp, collect, &after, &stats) == OG_OK);
    CHECK(after.text == first.text);

    // A conversation longer than the context drops its oldest turns instead of failing.
    std::string filler;
    for (int i = 0; i < 260; ++i) filler += "The quick brown fox jumps over the lazy dog. ";
    og_message longchat[] = {{"system", "Answer in one short sentence."},
                             {"user", filler.c_str()},
                             {"assistant", "Noted."},
                             {"user", filler.c_str()},
                             {"assistant", "Noted."},
                             {"user", "What is the capital of France? /no_think"}};
    Collected trimmed;
    CHECK(og_engine_generate(e, longchat, 6, &gp, collect, &trimmed, &stats) == OG_OK);
    CHECK(stats.dropped_messages >= 2);
    CHECK(trimmed.text.find("Paris") != std::string::npos);
    std::printf("long conversation: dropped %d messages, prompt %d tokens\n", stats.dropped_messages, stats.prompt_tokens);

    // One message larger than the whole context is an error the caller can show.
    std::string huge;
    for (int i = 0; i < 2500; ++i) huge += "word ";
    og_message toobig[] = {{"user", huge.c_str()}};
    CHECK(og_engine_generate(e, toobig, 1, &gp, collect, nullptr, &stats) == OG_ERROR_CONTEXT_FULL);

    // Unload and reload.
    og_engine_unload(e);
    CHECK(!og_engine_is_loaded(e));
    CHECK(og_engine_generate(e, hello, 1, &gp, collect, nullptr, &stats) == OG_ERROR_NO_MODEL);
    CHECK(og_engine_load(e, &lp, nullptr, nullptr) == OG_OK);
    Collected reloaded;
    CHECK(og_engine_generate(e, q1, 2, &gp, collect, &reloaded, &stats) == OG_OK);
    CHECK(reloaded.text == first.text);

    og_engine_destroy(e);
    if (failures == 0) std::puts("engine: all checks passed");
    return failures == 0 ? 0 : 1;
}

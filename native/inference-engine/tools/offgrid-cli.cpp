// offgrid-cli: chat with a local model from a terminal, using the same engine
// the mobile app uses. Useful for testing models and measuring speed.
//
//   offgrid-cli -m model.gguf [-c 4096] [-t threads] [-ngl layers] [-p "one-shot prompt"]

#include "offgrid/engine.h"

#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <iostream>
#include <string>
#include <vector>

static bool print_token(const char * piece, void *) {
    std::fputs(piece, stdout);
    std::fflush(stdout);
    return true;
}

int main(int argc, char ** argv) {
    og_load_params lp{};
    lp.use_mmap = true;
    std::string one_shot;
    for (int i = 1; i < argc; ++i) {
        const bool has_value = i + 1 < argc;
        if (!std::strcmp(argv[i], "-m") && has_value) lp.model_path = argv[++i];
        else if (!std::strcmp(argv[i], "-c") && has_value) lp.n_ctx = static_cast<uint32_t>(std::atoi(argv[++i]));
        else if (!std::strcmp(argv[i], "-t") && has_value) lp.n_threads = std::atoi(argv[++i]);
        else if (!std::strcmp(argv[i], "-ngl") && has_value) lp.n_gpu_layers = std::atoi(argv[++i]);
        else if (!std::strcmp(argv[i], "-p") && has_value) one_shot = argv[++i];
        else {
            std::fprintf(stderr, "usage: %s -m model.gguf [-c context] [-t threads] [-ngl gpu_layers] [-p prompt]\n", argv[0]);
            return 2;
        }
    }
    if (!lp.model_path) {
        std::fprintf(stderr, "usage: %s -m model.gguf [-c context] [-t threads] [-ngl gpu_layers] [-p prompt]\n", argv[0]);
        return 2;
    }

    og_engine * engine = og_engine_create();
    if (og_engine_load(engine, &lp, nullptr, nullptr) != OG_OK) {
        std::fprintf(stderr, "error: %s\n", og_engine_last_error(engine));
        return 1;
    }
    og_model_info info{};
    og_engine_model_info(engine, &info);
    std::fprintf(stderr, "%s | %.0f MB | context %u | %d threads | loaded in %.0f ms | llama.cpp %s\n", info.description,
                 info.size_bytes / 1e6, info.n_ctx, info.n_threads, info.load_ms, og_engine_backend_version());

    std::vector<std::string> roles, contents;
    for (;;) {
        std::string user = one_shot;
        if (one_shot.empty()) {
            std::fputs("\n> ", stderr);
            if (!std::getline(std::cin, user) || user.empty()) break;
        }
        roles.push_back("user");
        contents.push_back(user);

        std::vector<og_message> messages;
        for (size_t i = 0; i < roles.size(); ++i) messages.push_back({roles[i].c_str(), contents[i].c_str()});

        struct Reply { std::string text; } reply;
        og_stats stats{};
        const og_status status = og_engine_generate(
            engine, messages.data(), messages.size(), nullptr,
            [](const char * piece, void * ud) {
                static_cast<Reply *>(ud)->text += piece;
                return print_token(piece, nullptr);
            },
            &reply, &stats);
        std::fputs("\n", stdout);
        if (status != OG_OK) {
            std::fprintf(stderr, "error: %s\n", og_engine_last_error(engine));
            return 1;
        }
        std::fprintf(stderr, "[%d prompt tokens (%d cached) in %.0f ms | %d tokens at %.1f tok/s | first token %.0f ms]\n",
                     stats.prompt_tokens, stats.cached_tokens, stats.prompt_ms, stats.generated_tokens,
                     stats.generation_ms > 0 ? stats.generated_tokens / (stats.generation_ms / 1000.0) : 0.0, stats.first_token_ms);
        roles.push_back("assistant");
        contents.push_back(reply.text);
        if (!one_shot.empty()) break;
    }
    og_engine_destroy(engine);
    return 0;
}

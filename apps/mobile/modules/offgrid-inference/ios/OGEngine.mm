#import "OGEngine.h"

#include <string>
#include <vector>

#include "offgrid/engine.h"

namespace {

bool on_progress(float progress, void * ud) {
    BOOL (^block)(float) = (__bridge BOOL (^)(float))ud;
    return block(progress);
}

bool on_token(const char * piece, void * ud) {
    BOOL (^block)(NSString *) = (__bridge BOOL (^)(NSString *))ud;
    // The engine only hands over complete UTF-8 sequences.
    NSString * text = [NSString stringWithUTF8String:piece];
    if (!text) return true;
    return block(text);
}

}  // namespace

@implementation OGEngine {
    og_engine * _engine;
}

+ (NSString *)backendVersion {
    return [NSString stringWithUTF8String:og_engine_backend_version()] ?: @"unknown";
}

- (instancetype)init {
    if ((self = [super init])) {
        _engine = og_engine_create();
    }
    return self;
}

- (void)dealloc {
    if (_engine) {
        og_engine_cancel(_engine);
        og_engine_destroy(_engine);
    }
}

- (BOOL)isLoaded {
    return og_engine_is_loaded(_engine);
}

- (NSString *)lastError {
    return [NSString stringWithUTF8String:og_engine_last_error(_engine)] ?: @"";
}

- (NSInteger)loadPath:(NSString *)path
          contextSize:(NSInteger)contextSize
              threads:(NSInteger)threads
            gpuLayers:(NSInteger)gpuLayers
             progress:(BOOL (^)(float))progress {
    const std::string model_path = path.UTF8String ?: "";
    og_load_params params{};
    params.model_path = model_path.c_str();
    params.n_ctx = static_cast<uint32_t>(contextSize < 0 ? 0 : contextSize);
    params.n_threads = static_cast<int32_t>(threads);
    params.n_gpu_layers = static_cast<int32_t>(gpuLayers);
    params.use_mmap = true;
    if (!progress) return og_engine_load(_engine, &params, nullptr, nullptr);
    return og_engine_load(_engine, &params, on_progress, (__bridge void *)progress);
}

- (void)unload {
    og_engine_unload(_engine);
}

- (void)cancel {
    og_engine_cancel(_engine);
}

- (NSDictionary<NSString *, id> *)modelInfo {
    og_model_info info{};
    if (!og_engine_model_info(_engine, &info)) return nil;
    return @{
        @"description" : [NSString stringWithUTF8String:info.description] ?: @"",
        @"sizeBytes" : @(static_cast<double>(info.size_bytes)),
        @"parameterCount" : @(static_cast<double>(info.n_params)),
        @"trainedContextSize" : @(info.n_ctx_train),
        @"contextSize" : @(info.n_ctx),
        @"threads" : @(info.n_threads),
        @"loadMs" : @(info.load_ms),
    };
}

- (NSDictionary<NSString *, NSNumber *> *)generateWithRoles:(NSArray<NSString *> *)roles
                                                   contents:(NSArray<NSString *> *)contents
                                                  maxTokens:(NSInteger)maxTokens
                                                       topK:(NSInteger)topK
                                                       seed:(NSInteger)seed
                                                temperature:(float)temperature
                                                       topP:(float)topP
                                                       minP:(float)minP
                                              repeatPenalty:(float)repeatPenalty
                                                    onToken:(BOOL (^)(NSString *))onToken {
    const NSUInteger n = MIN(roles.count, contents.count);
    std::vector<std::string> role_storage, content_storage;
    role_storage.reserve(n);
    content_storage.reserve(n);
    for (NSUInteger i = 0; i < n; ++i) {
        role_storage.emplace_back(roles[i].UTF8String ?: "");
        content_storage.emplace_back(contents[i].UTF8String ?: "");
    }
    std::vector<og_message> messages;
    messages.reserve(n);
    for (NSUInteger i = 0; i < n; ++i) messages.push_back({role_storage[i].c_str(), content_storage[i].c_str()});

    og_generate_params params = og_generate_default_params();
    params.max_tokens = static_cast<int32_t>(maxTokens);
    params.top_k = static_cast<int32_t>(topK);
    params.seed = static_cast<uint32_t>(seed);
    params.temperature = temperature;
    params.top_p = topP;
    params.min_p = minP;
    params.repeat_penalty = repeatPenalty;

    og_stats stats{};
    const og_status status =
        og_engine_generate(_engine, messages.data(), messages.size(), &params, on_token, (__bridge void *)onToken, &stats);

    return @{
        @"status" : @(static_cast<int>(status)),
        @"promptTokens" : @(stats.prompt_tokens),
        @"cachedTokens" : @(stats.cached_tokens),
        @"generatedTokens" : @(stats.generated_tokens),
        @"droppedMessages" : @(stats.dropped_messages),
        @"promptMs" : @(stats.prompt_ms),
        @"firstTokenMs" : @(stats.first_token_ms),
        @"generationMs" : @(stats.generation_ms),
        @"stopReason" : @(static_cast<int>(stats.stop_reason)),
    };
}

@end

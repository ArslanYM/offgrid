// Objective-C face of the OFFGRID engine's C API, so Swift can call it.
// It only converts types; all logic is in the engine (native/inference-engine).

#import <Foundation/Foundation.h>

NS_ASSUME_NONNULL_BEGIN

@interface OGEngine : NSObject

/// Version of the bundled llama.cpp.
@property(class, nonatomic, readonly) NSString *backendVersion;

@property(nonatomic, readonly) BOOL isLoaded;
/// Detail for the last status that was not 0.
@property(nonatomic, readonly) NSString *lastError;

/// Loads a model and returns the engine's status code (0 = success). `progress` may return NO to cancel.
- (NSInteger)loadPath:(NSString *)path
          contextSize:(NSInteger)contextSize
              threads:(NSInteger)threads
            gpuLayers:(NSInteger)gpuLayers
             progress:(BOOL (^_Nullable)(float progress))progress;

- (void)unload;

/// Safe from any thread; takes effect within one token.
- (void)cancel;

/// description, sizeBytes, parameterCount, trainedContextSize, contextSize, threads, loadMs — or nil if nothing is loaded.
- (nullable NSDictionary<NSString *, id> *)modelInfo;

/// Blocks until the reply is finished. `onToken` receives complete characters and may return NO to stop.
/// The result holds "status" (0 = success) and the generation figures.
- (NSDictionary<NSString *, NSNumber *> *)generateWithRoles:(NSArray<NSString *> *)roles
                                                   contents:(NSArray<NSString *> *)contents
                                                  maxTokens:(NSInteger)maxTokens
                                                       topK:(NSInteger)topK
                                                       seed:(NSInteger)seed
                                                temperature:(float)temperature
                                                       topP:(float)topP
                                                       minP:(float)minP
                                              repeatPenalty:(float)repeatPenalty
                                                    onToken:(BOOL (^)(NSString *text))onToken;

@end

NS_ASSUME_NONNULL_END

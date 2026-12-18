cmake_minimum_required(VERSION 3.22)
project(offgrid_inference_jni LANGUAGES C CXX)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

# Inference compiled without optimisation is many times slower, to the point of
# being unusable. Debug app builds therefore still get an optimised engine.
set(CMAKE_C_FLAGS_DEBUG "${CMAKE_C_FLAGS_RELEASE}")
set(CMAKE_CXX_FLAGS_DEBUG "${CMAKE_CXX_FLAGS_RELEASE}")

# The engine is shared with other platforms and lives at the repository root.
set(OFFGRID_ENGINE_DIR ${CMAKE_CURRENT_SOURCE_DIR}/../../../../../../../../native/inference-engine)
set(OFFGRID_BUILD_TOOLS OFF CACHE BOOL "" FORCE)
set(OFFGRID_BUILD_TESTS OFF CACHE BOOL "" FORCE)
add_subdirectory(${OFFGRID_ENGINE_DIR} offgrid-engine)

add_library(offgrid_inference_jni SHARED offgrid_jni.cpp)
target_link_libraries(offgrid_inference_jni PRIVATE offgrid_engine log)
target_link_options(offgrid_inference_jni PRIVATE -Wl,--gc-sections)

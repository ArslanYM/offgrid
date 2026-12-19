cmake_minimum_required(VERSION 3.22)
project(offgrid_engine VERSION 0.1.0 LANGUAGES C CXX)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_POSITION_INDEPENDENT_CODE ON)

if(NOT CMAKE_BUILD_TYPE AND NOT CMAKE_CONFIGURATION_TYPES)
    set(CMAKE_BUILD_TYPE Release)
endif()

option(OFFGRID_BUILD_TOOLS "Build the offgrid-cli command-line tool" ${PROJECT_IS_TOP_LEVEL})
option(OFFGRID_BUILD_TESTS "Build the engine tests" ${PROJECT_IS_TOP_LEVEL})

# --- llama.cpp ------------------------------------------------------------------------------
# Only the core library is built: no server, tools, examples or HTTP client.
set(LLAMA_DIR ${CMAKE_CURRENT_SOURCE_DIR}/vendor/llama.cpp)
if(NOT EXISTS ${LLAMA_DIR}/CMakeLists.txt)
    message(FATAL_ERROR "llama.cpp is missing. Run: git submodule update --init --recursive")
endif()

set(BUILD_SHARED_LIBS OFF CACHE BOOL "" FORCE)
set(LLAMA_BUILD_COMMON OFF CACHE BOOL "" FORCE)
set(LLAMA_BUILD_TESTS OFF CACHE BOOL "" FORCE)
set(LLAMA_BUILD_TOOLS OFF CACHE BOOL "" FORCE)
set(LLAMA_BUILD_EXAMPLES OFF CACHE BOOL "" FORCE)
set(LLAMA_BUILD_SERVER OFF CACHE BOOL "" FORCE)
set(LLAMA_BUILD_APP OFF CACHE BOOL "" FORCE)
set(LLAMA_OPENSSL OFF CACHE BOOL "" FORCE)
set(LLAMA_ALL_WARNINGS OFF CACHE BOOL "" FORCE)
# Builds must run on devices other than the build machine.
set(GGML_NATIVE OFF CACHE BOOL "" FORCE)
# "Repack" converts weights to a CPU-specific layout at load time by copying them into heap memory, which
# doubles the footprint of a memory-mapped model (measured: 1.21 GB -> 0.57 GB for Qwen3 0.6B Q8_0, same speed).
# On phones memory is the scarce resource, so weights stay in the mapped file where the OS can page them.
set(GGML_CPU_REPACK OFF CACHE BOOL "" FORCE)
if(ANDROID OR IOS)
    # OpenMP needs a runtime library that is awkward to ship on phones; ggml's own thread pool is used instead.
    set(GGML_OPENMP OFF CACHE BOOL "" FORCE)
endif()

add_subdirectory(${LLAMA_DIR} llama.cpp EXCLUDE_FROM_ALL)

# The pinned llama.cpp release, recorded in the binary.
execute_process(
    COMMAND git describe --tags --always
    WORKING_DIRECTORY ${LLAMA_DIR}
    OUTPUT_VARIABLE OFFGRID_LLAMA_VERSION
    OUTPUT_STRIP_TRAILING_WHITESPACE
    ERROR_QUIET)
if(NOT OFFGRID_LLAMA_VERSION)
    set(OFFGRID_LLAMA_VERSION "unknown")
endif()

# --- engine ------------------------------------------------------------------------------------
add_library(offgrid_engine STATIC src/engine.cpp)
target_include_directories(offgrid_engine PUBLIC include PRIVATE src)
target_compile_definitions(offgrid_engine PRIVATE OFFGRID_LLAMA_VERSION="${OFFGRID_LLAMA_VERSION}")
target_compile_options(offgrid_engine PRIVATE -Wall -Wextra)
target_link_libraries(offgrid_engine PRIVATE llama)
if(ANDROID)
    target_link_libraries(offgrid_engine PRIVATE log)
endif()

if(OFFGRID_BUILD_TOOLS)
    add_executable(offgrid-cli tools/offgrid-cli.cpp)
    target_link_libraries(offgrid-cli PRIVATE offgrid_engine)
endif()

if(OFFGRID_BUILD_TESTS)
    enable_testing()
    add_executable(utf8_test tests/utf8_test.cpp)
    target_include_directories(utf8_test PRIVATE src)
    add_test(NAME utf8 COMMAND utf8_test)

    # Runs real inference. Needs OFFGRID_TEST_MODEL to point at a GGUF file; skipped otherwise.
    add_executable(engine_test tests/engine_test.cpp)
    target_link_libraries(engine_test PRIVATE offgrid_engine)
    add_test(NAME engine COMMAND engine_test)
    set_tests_properties(engine PROPERTIES SKIP_RETURN_CODE 77 TIMEOUT 600)
endif()

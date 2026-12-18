#include "utf8.h"

#include <cstdio>
#include <string>

static int failures = 0;
#define CHECK(cond) do { if (!(cond)) { std::fprintf(stderr, "FAIL %s:%d: %s\n", __FILE__, __LINE__, #cond); ++failures; } } while (0)

int main() {
    using offgrid::utf8_incomplete_tail;
    using offgrid::utf8_take_complete;

    CHECK(utf8_incomplete_tail("") == 0);
    CHECK(utf8_incomplete_tail("hello") == 0);
    CHECK(utf8_incomplete_tail("caf\xC3\xA9") == 0);          // é complete
    CHECK(utf8_incomplete_tail("caf\xC3") == 1);              // é lead byte only
    CHECK(utf8_incomplete_tail("\xE2\x82") == 2);             // € missing one byte
    CHECK(utf8_incomplete_tail("\xE2\x82\xAC") == 0);         // € complete
    CHECK(utf8_incomplete_tail("\xF0\x9F\x98") == 3);         // emoji missing one byte
    CHECK(utf8_incomplete_tail("\xF0\x9F\x98\x80") == 0);     // emoji complete
    CHECK(utf8_incomplete_tail("a\xF0") == 1);

    // An emoji split across three pieces is delivered once, whole.
    std::string pending, out, all;
    const char * pieces[] = {"ok \xF0", "\x9F\x98", "\x80 done"};
    const size_t lens[] = {4, 2, 6};
    utf8_take_complete(pending, pieces[0], lens[0], out);
    CHECK(out == "ok ");
    all += out;
    utf8_take_complete(pending, pieces[1], lens[1], out);
    CHECK(out.empty());
    all += out;
    utf8_take_complete(pending, pieces[2], lens[2], out);
    CHECK(out == "\xF0\x9F\x98\x80 done");
    all += out;
    CHECK(all == "ok \xF0\x9F\x98\x80 done");
    CHECK(pending.empty());

    if (failures == 0) std::puts("utf8: all checks passed");
    return failures == 0 ? 0 : 1;
}

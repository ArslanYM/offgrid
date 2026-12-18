// UTF-8 boundary handling for streamed token pieces.
#pragma once

#include <cstddef>
#include <string>

namespace offgrid {

// Number of bytes at the end of `s` that begin a multi-byte UTF-8 sequence
// which is not yet complete. Tokens can split a character across pieces;
// those bytes must be held back until the rest arrives.
inline size_t utf8_incomplete_tail(const std::string & s) {
    const size_t n = s.size();
    // A sequence is at most 4 bytes, so only the last 3 bytes can start an incomplete one.
    for (size_t back = 1; back <= 3 && back <= n; ++back) {
        const unsigned char c = static_cast<unsigned char>(s[n - back]);
        if ((c & 0xC0) == 0x80) continue;  // continuation byte: keep looking for the lead byte
        size_t need = 0;
        if ((c & 0xE0) == 0xC0) need = 2;
        else if ((c & 0xF0) == 0xE0) need = 3;
        else if ((c & 0xF8) == 0xF0) need = 4;
        else return 0;                      // ASCII or invalid lead byte: nothing to hold back
        return need > back ? back : 0;
    }
    return 0;
}

// Appends `piece` to `pending` and moves every complete character into `out`.
inline void utf8_take_complete(std::string & pending, const char * piece, size_t len, std::string & out) {
    pending.append(piece, len);
    const size_t hold = utf8_incomplete_tail(pending);
    out.assign(pending, 0, pending.size() - hold);
    pending.erase(0, pending.size() - hold);
}

}  // namespace offgrid

package io.github.revenge.xposed.tweaks

import java.io.DataInputStream
import java.io.InputStream

internal class LocalBundle(val manifest: ByteArray, val signature: ByteArray, val payload: ByteArray) {
    companion object {
        fun read(input: InputStream): LocalBundle = DataInputStream(input).use { stream ->
            require(stream.readInt() == 0x45435331)
            fun field(limit: Int): ByteArray {
                val n = stream.readInt()
                require(n in 1..limit)
                return ByteArray(n).also { stream.readFully(it) }
            }
            val result = LocalBundle(field(1048576), field(1048576), field(64 * 1048576))
            require(stream.read() == -1)
            result
        }
    }
}

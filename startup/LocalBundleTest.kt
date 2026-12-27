package io.github.revenge.xposed.tweaks

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFails

class LocalBundleTest {
    private val sample = byteArrayOf(69,67,83,49,0,0,0,1,109,0,0,0,1,115,0,0,0,2,106,115)
    @Test fun roundTrip() {
        val b = LocalBundle.read(sample.inputStream())
        assertEquals("m", b.manifest.decodeToString())
        assertEquals("s", b.signature.decodeToString())
        assertEquals("js", b.payload.decodeToString())
    }
    @Test fun malformed() {
        for (size in sample.indices) assertFails { LocalBundle.read(sample.copyOf(size).inputStream()) }
        assertFails { LocalBundle.read((sample + 0.toByte()).inputStream()) }
        assertFails { LocalBundle.read(sample.clone().apply { this[4] = 127 }.inputStream()) }
    }
}

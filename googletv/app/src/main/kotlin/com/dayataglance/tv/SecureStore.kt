package com.dayataglance.tv

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Log
import java.io.File
import java.io.IOException
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

/**
 * The session at rest, as the Neutrino apps keep theirs: sealed with an AES-256-GCM key that lives in
 * the Android Keystore, in hardware where the TV has it, and never leaves it.
 */
class SecureStore(context: Context) : SavedStore {
    private val file = File(context.noBackupFilesDir, "session.bin")

    private fun key(): SecretKey {
        val keyStore = KeyStore.getInstance(KEYSTORE).apply { load(null) }
        (keyStore.getKey(ALIAS, null) as? SecretKey)?.let { return it }
        val generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, KEYSTORE)
        generator.init(
            KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setKeySize(256)
                .build(),
        )
        return generator.generateKey()
    }

    @Synchronized
    override fun load(): Saved? {
        if (!file.exists()) return null
        return try {
            val data = file.readBytes()
            val cipher = Cipher.getInstance(TRANSFORMATION)
            cipher.init(Cipher.DECRYPT_MODE, key(), GCMParameterSpec(128, data, 0, IV_BYTES))
            json.decodeFromString<Saved>(cipher.doFinal(data, IV_BYTES, data.size - IV_BYTES).decodeToString())
        } catch (e: Exception) {
            // One that will not open is gone for good: the TV is set up again.
            Log.e("SecureStore", "could not open the session: ${e.javaClass.simpleName}")
            null
        }
    }

    @Synchronized
    override fun save(saved: Saved) {
        val cipher = Cipher.getInstance(TRANSFORMATION)
        cipher.init(Cipher.ENCRYPT_MODE, key())
        val sealed = cipher.iv + cipher.doFinal(json.encodeToString(Saved.serializer(), saved).toByteArray())
        val tmp = File(file.path + ".tmp")
        tmp.writeBytes(sealed)
        if (!tmp.renameTo(file)) throw IOException("could not save the session")
    }

    @Synchronized
    override fun clear() { file.delete() }

    private companion object {
        const val ALIAS = "dayataglance.session"
        const val KEYSTORE = "AndroidKeyStore"
        const val TRANSFORMATION = "AES/GCM/NoPadding"
        const val IV_BYTES = 12
    }
}

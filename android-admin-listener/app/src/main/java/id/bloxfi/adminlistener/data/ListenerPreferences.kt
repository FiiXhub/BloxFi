package id.bloxfi.adminlistener.data

import android.content.Context
import android.content.SharedPreferences
import android.net.Uri
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKey
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import org.json.JSONArray
import org.json.JSONObject

data class PairingPayload(
    val webhookUrl: String,
    val apiKey: String,
    val webhookSecret: String,
    val monitoredPackages: Set<String>? = null
)

data class DiagnosticEvent(
    val packageName: String,
    val titlePreview: String,
    val decision: String,
    val timeMs: Long
)

object ListenerRuntimeState {
    private val _isServiceBound = MutableStateFlow(false)
    val isServiceBound: StateFlow<Boolean> = _isServiceBound.asStateFlow()

    private val _lastBoundAtMs = MutableStateFlow(0L)
    val lastBoundAtMs: StateFlow<Long> = _lastBoundAtMs.asStateFlow()

    private val _rawNotificationsSeen = MutableStateFlow(0)
    val rawNotificationsSeen: StateFlow<Int> = _rawNotificationsSeen.asStateFlow()

    fun markServiceBound(bound: Boolean) {
        _isServiceBound.value = bound
        if (bound) {
            _lastBoundAtMs.value = System.currentTimeMillis()
        }
    }

    fun incrementRawNotificationsSeen() {
        _rawNotificationsSeen.value = _rawNotificationsSeen.value + 1
    }
}

class ListenerPreferences private constructor(context: Context) {

    private val appContext = context.applicationContext

    // Encrypted store strictly for API Key, HMAC Secret, Webhook URL
    private val secretPrefs: SharedPreferences = createSecurePrefs(appContext)

    // Standard in-memory-cached SharedPreferences for instant, zero-crypto-lag & cross-component sync
    private val runtimePrefs: SharedPreferences =
        appContext.getSharedPreferences("bloxfi_listener_runtime", Context.MODE_PRIVATE)

    private val _diagnosticsFlow = MutableStateFlow<List<DiagnosticEvent>>(emptyList())
    val diagnosticsFlow: StateFlow<List<DiagnosticEvent>> = _diagnosticsFlow.asStateFlow()

    private val _monitoredPackagesFlow = MutableStateFlow<Set<String>>(DEFAULT_PACKAGES)
    val monitoredPackagesFlow: StateFlow<Set<String>> = _monitoredPackagesFlow.asStateFlow()

    init {
        migrateLegacyPrefsIfNeeded()
        _monitoredPackagesFlow.value = readMonitoredPackagesInternal()
        _diagnosticsFlow.value = readDiagnosticsInternal()
    }

    private fun migrateLegacyPrefsIfNeeded() {
        if (!runtimePrefs.getBoolean(KEY_MIGRATED_RUNTIME_V3, false)) {
            val legacyEnabled = secretPrefs.getBoolean(KEY_LISTENER_ENABLED, true)
            val legacyPackages = secretPrefs.getStringSet(KEY_MONITORED_PACKAGES, null)
            val legacyTheme = secretPrefs.getString(KEY_THEME_MODE, "SYSTEM") ?: "SYSTEM"
            val legacyDiag = secretPrefs.getString(KEY_DIAGNOSTICS_JSON, null)

            val merged = DEFAULT_PACKAGES.toMutableSet()
            if (!legacyPackages.isNullOrEmpty()) {
                merged.addAll(legacyPackages.map { it.trim() }.filter { it.isNotEmpty() })
            }
            val existingRuntime = runtimePrefs.getStringSet(KEY_MONITORED_PACKAGES, null)
            if (!existingRuntime.isNullOrEmpty()) {
                merged.addAll(existingRuntime.map { it.trim() }.filter { it.isNotEmpty() })
            }

            runtimePrefs.edit()
                .putBoolean(KEY_LISTENER_ENABLED, legacyEnabled)
                .putStringSet(KEY_MONITORED_PACKAGES, merged)
                .putString(KEY_THEME_MODE, legacyTheme)
                .apply {
                    if (!legacyDiag.isNullOrBlank()) {
                        putString(KEY_DIAGNOSTICS_JSON, legacyDiag)
                    }
                }
                .putBoolean(KEY_MIGRATED_RUNTIME_V3, true)
                .apply()
        }
    }

    var webhookUrl: String
        get() = secretPrefs.getString(KEY_WEBHOOK_URL, DEFAULT_WEBHOOK_URL) ?: DEFAULT_WEBHOOK_URL
        set(value) = secretPrefs.edit().putString(KEY_WEBHOOK_URL, value.trim()).apply()

    var apiKey: String
        get() = secretPrefs.getString(KEY_API_KEY, "") ?: ""
        set(value) = secretPrefs.edit().putString(KEY_API_KEY, value.trim()).apply()

    var webhookSecret: String
        get() = secretPrefs.getString(KEY_WEBHOOK_SECRET, "") ?: ""
        set(value) = secretPrefs.edit().putString(KEY_WEBHOOK_SECRET, value.trim()).apply()

    private fun readMonitoredPackagesInternal(): Set<String> {
        return runtimePrefs.getStringSet(KEY_MONITORED_PACKAGES, DEFAULT_PACKAGES)
            ?.map { it.trim() }
            ?.filter { it.isNotEmpty() }
            ?.toSet()
            ?.ifEmpty { DEFAULT_PACKAGES }
            ?: DEFAULT_PACKAGES
    }

    var monitoredPackages: Set<String>
        get() = _monitoredPackagesFlow.value
        set(value) {
            val cleaned = value.map { it.trim() }.filter { it.isNotEmpty() }.toSet()
            runtimePrefs.edit().putStringSet(KEY_MONITORED_PACKAGES, cleaned).apply()
            _monitoredPackagesFlow.value = cleaned
        }

    @Volatile
    private var cachedEnabled: Boolean = runtimePrefs.getBoolean(KEY_LISTENER_ENABLED, true)

    var listenerEnabled: Boolean
        get() = cachedEnabled
        set(value) {
            cachedEnabled = value
            runtimePrefs.edit().putBoolean(KEY_LISTENER_ENABLED, value).apply()
        }

    @Volatile
    private var cachedSmartAutoDetect: Boolean = runtimePrefs.getBoolean(KEY_SMART_AUTO_DETECT, true)

    var smartAutoDetect: Boolean
        get() = cachedSmartAutoDetect
        set(value) {
            cachedSmartAutoDetect = value
            runtimePrefs.edit().putBoolean(KEY_SMART_AUTO_DETECT, value).apply()
        }

    var activeMerchantName: String
        get() = runtimePrefs.getString("active_merchant_name", "") ?: ""
        set(value) = runtimePrefs.edit().putString("active_merchant_name", value.trim()).apply()

    var activeAcquirerName: String
        get() = runtimePrefs.getString("active_acquirer_name", "") ?: ""
        set(value) = runtimePrefs.edit().putString("active_acquirer_name", value.trim()).apply()

    var activeMerchantCity: String
        get() = runtimePrefs.getString("active_merchant_city", "") ?: ""
        set(value) = runtimePrefs.edit().putString("active_merchant_city", value.trim()).apply()

    var syncedMerchantCount: Int
        get() = runtimePrefs.getInt("synced_merchant_count", 0)
        set(value) = runtimePrefs.edit().putInt("synced_merchant_count", value).apply()

    var lastSyncedAt: String
        get() = runtimePrefs.getString("last_synced_at", "") ?: ""
        set(value) = runtimePrefs.edit().putString("last_synced_at", value.trim()).apply()

    /** SYSTEM | LIGHT | DARK */
    var themeMode: String
        get() = runtimePrefs.getString(KEY_THEME_MODE, "SYSTEM") ?: "SYSTEM"
        set(value) = runtimePrefs.edit().putString(KEY_THEME_MODE, value).apply()

    fun applyPairing(payload: PairingPayload) {
        val secEditor = secretPrefs.edit()
        if (payload.webhookUrl.startsWith("https://", ignoreCase = true)) {
            secEditor.putString(KEY_WEBHOOK_URL, payload.webhookUrl.trim())
        }
        if (payload.apiKey.isNotBlank()) {
            secEditor.putString(KEY_API_KEY, payload.apiKey.trim())
        }
        if (payload.webhookSecret.isNotBlank()) {
            secEditor.putString(KEY_WEBHOOK_SECRET, payload.webhookSecret.trim())
        }
        secEditor.apply()

        // Always merge with DEFAULT_PACKAGES + existing so pairing NEVER drops GoPay/merchant apps
        val merged = DEFAULT_PACKAGES.toMutableSet().apply {
            addAll(_monitoredPackagesFlow.value)
            payload.monitoredPackages
                ?.map { it.trim() }
                ?.filter { it.isNotEmpty() }
                ?.let { addAll(it) }
        }
        cachedEnabled = true
        runtimePrefs.edit()
            .putStringSet(KEY_MONITORED_PACKAGES, merged)
            .putBoolean(KEY_LISTENER_ENABLED, true)
            .apply()
        _monitoredPackagesFlow.value = merged
    }

    @Synchronized
    fun recordDiagnostic(packageName: String, titlePreview: String, decision: String) {
        try {
            val existing = _diagnosticsFlow.value.toMutableList()
            existing.add(
                0,
                DiagnosticEvent(
                    packageName = packageName.take(100),
                    titlePreview = titlePreview.take(120),
                    decision = decision.take(140),
                    timeMs = System.currentTimeMillis()
                )
            )
            val trimmed = existing.take(20)
            val arr = JSONArray()
            for (ev in trimmed) {
                arr.put(
                    JSONObject().apply {
                        put("pkg", ev.packageName)
                        put("title", ev.titlePreview)
                        put("decision", ev.decision)
                        put("ts", ev.timeMs)
                    }
                )
            }
            runtimePrefs.edit().putString(KEY_DIAGNOSTICS_JSON, arr.toString()).apply()
            _diagnosticsFlow.value = trimmed
        } catch (_: Throwable) {
            // non-fatal diagnostic helper
        }
    }

    fun getDiagnostics(): List<DiagnosticEvent> = _diagnosticsFlow.value

    @Synchronized
    fun clearDiagnostics() {
        runtimePrefs.edit().remove(KEY_DIAGNOSTICS_JSON).apply()
        _diagnosticsFlow.value = emptyList()
    }

    private fun readDiagnosticsInternal(): List<DiagnosticEvent> {
        return try {
            val raw = runtimePrefs.getString(KEY_DIAGNOSTICS_JSON, null) ?: return emptyList()
            val arr = JSONArray(raw)
            buildList {
                for (i in 0 until arr.length()) {
                    val obj = arr.optJSONObject(i) ?: continue
                    val pkg = obj.optString("pkg", "").trim()
                    if (pkg.isNotEmpty()) {
                        add(
                            DiagnosticEvent(
                                packageName = pkg,
                                titlePreview = obj.optString("title", ""),
                                decision = obj.optString("decision", ""),
                                timeMs = obj.optLong("ts", 0L)
                            )
                        )
                    }
                }
            }
        } catch (_: Throwable) {
            emptyList()
        }
    }

    companion object {
        const val DEFAULT_WEBHOOK_URL = "https://bloxfi.id/api/webhooks/payment-notification"

        @Volatile
        private var INSTANCE: ListenerPreferences? = null

        fun getInstance(context: Context): ListenerPreferences {
            return INSTANCE ?: synchronized(this) {
                INSTANCE ?: ListenerPreferences(context.applicationContext).also { INSTANCE = it }
            }
        }

        val PRESET_PACKAGES = linkedMapOf(
            "com.shopee.merchant.id" to "Shopee Partner (Merchant)",
            "com.shopeepay.merchant.id" to "ShopeePay Merchant",
            "com.shopee.food.merchant.id" to "ShopeeFood Merchant",
            "com.airpay.indonesia" to "AirPay / ShopeePay",
            "com.shopeepay.id" to "ShopeePay",
            "com.shopee.id" to "Shopee",
            "com.gojek.partner" to "GoBiz Merchant",
            "com.gopay.merchant" to "GoPay Merchant",
            "com.gopay.app" to "GoPay",
            "com.gojek.app" to "Gojek",
            "id.dana.merchant" to "DANA Bisnis",
            "id.dana" to "DANA",
            "com.ovo.merchant" to "OVO Merchant",
            "com.ovo.app" to "OVO",
            "com.bca.merchant" to "Merchant BCA",
            "com.bca" to "BCA mobile",
            "com.bca.mybca.omni.android" to "myBCA",
            "id.co.bri.brimerchant" to "BRImerchant",
            "id.co.bri.brimo" to "BRImo BRI",
            "id.co.bankmandiri.merchant" to "Livin' Merchant",
            "id.co.bankmandiri.livin" to "Livin' Mandiri",
            "id.co.bni.wondr" to "wondr BNI",
            "src.com.bni" to "BNI Mobile Banking",
            "com.seabank.indonesia" to "SeaBank",
            "com.bsi.mobile" to "BSI Mobile",
            "com.jago.digitalBanking" to "Bank Jago",
            "com.linkaja.id" to "LinkAja"
        )

        val DEFAULT_PACKAGES = setOf(
            "com.shopee.merchant.id",
            "com.shopeepay.merchant.id",
            "com.shopee.food.merchant.id",
            "com.airpay.indonesia",
            "com.shopeepay.id",
            "com.shopee.id",
            "com.gojek.partner",
            "com.gopay.merchant",
            "com.gopay.app",
            "com.gojek.app",
            "id.dana.merchant",
            "id.dana",
            "com.ovo.merchant",
            "com.ovo.app",
            "com.bca.merchant",
            "com.bca",
            "com.bca.mybca.omni.android",
            "id.co.bri.brimerchant",
            "id.co.bri.brimo",
            "id.co.bankmandiri.merchant",
            "id.co.bankmandiri.livin",
            "id.co.bni.wondr",
            "src.com.bni",
            "com.seabank.indonesia"
        )

        private const val KEY_WEBHOOK_URL = "webhook_url"
        private const val KEY_API_KEY = "api_key"
        private const val KEY_WEBHOOK_SECRET = "webhook_secret"
        private const val KEY_MONITORED_PACKAGES = "monitored_packages"
        private const val KEY_LISTENER_ENABLED = "listener_enabled"
        private const val KEY_SMART_AUTO_DETECT = "smart_auto_detect"
        private const val KEY_THEME_MODE = "theme_mode"
        private const val KEY_MIGRATED_RUNTIME_V3 = "migrated_runtime_v3"
        private const val KEY_DIAGNOSTICS_JSON = "diagnostics_json"

        fun parsePairingInput(raw: String): PairingPayload? {
            val trimmed = raw.trim()
            if (trimmed.isEmpty()) return null

            if (trimmed.startsWith("bloxfi-pair://", ignoreCase = true)) {
                return try {
                    val uri = Uri.parse(trimmed)
                    val url = uri.getQueryParameter("url").orEmpty().ifBlank { DEFAULT_WEBHOOK_URL }
                    val key = uri.getQueryParameter("key").orEmpty().trim()
                    val secret = uri.getQueryParameter("secret").orEmpty().trim()
                    val pkgsRaw = uri.getQueryParameter("pkgs").orEmpty()
                    val pkgs = pkgsRaw.split(",")
                        .map { it.trim() }
                        .filter { it.length >= 3 }
                        .toSet()
                        .ifEmpty { null }
                    if (key.isBlank() || secret.isBlank()) null
                    else PairingPayload(url, key, secret, pkgs)
                } catch (_: Throwable) {
                    null
                }
            }

            if (trimmed.startsWith("{")) {
                return try {
                    val obj = JSONObject(trimmed)
                    val url = obj.optString("webhookUrl", DEFAULT_WEBHOOK_URL).ifBlank { DEFAULT_WEBHOOK_URL }
                    val key = obj.optString("apiKey", obj.optString("xApiKey", "")).trim()
                    val secret = obj.optString("webhookSecret", obj.optString("secret", "")).trim()
                    val pkgsArr: JSONArray? = obj.optJSONArray("monitoredPackages")
                    val pkgs = if (pkgsArr != null && pkgsArr.length() > 0) {
                        buildSet {
                            for (i in 0 until pkgsArr.length()) {
                                val pkg = pkgsArr.optString(i, "").trim()
                                if (pkg.length >= 3) add(pkg)
                            }
                        }.ifEmpty { null }
                    } else null
                    if (key.isBlank() || secret.isBlank()) null
                    else PairingPayload(url, key, secret, pkgs)
                } catch (_: Throwable) {
                    null
                }
            }

            return null
        }

        private fun createSecurePrefs(context: Context): SharedPreferences {
            return try {
                val masterKey = MasterKey.Builder(context)
                    .setKeyScheme(MasterKey.KeyScheme.AES256_GCM)
                    .build()
                EncryptedSharedPreferences.create(
                    context,
                    "bloxfi_listener_secure_prefs",
                    masterKey,
                    EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
                    EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM
                )
            } catch (_: Throwable) {
                context.getSharedPreferences("bloxfi_listener_prefs_fallback", Context.MODE_PRIVATE)
            }
        }
    }
}

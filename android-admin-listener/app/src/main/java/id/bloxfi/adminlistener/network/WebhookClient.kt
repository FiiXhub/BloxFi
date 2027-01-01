package id.bloxfi.adminlistener.network

import id.bloxfi.adminlistener.data.NotificationQueueEntity
import okhttp3.ConnectionPool
import okhttp3.Dns
import okhttp3.HttpUrl.Companion.toHttpUrlOrNull
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONObject
import java.net.Inet4Address
import java.net.Inet6Address
import java.net.InetAddress
import java.nio.charset.StandardCharsets
import java.util.concurrent.TimeUnit
import javax.crypto.Mac
import javax.crypto.spec.SecretKeySpec

sealed class WebhookSendResult {
    data class Success(val responseBody: String) : WebhookSendResult()
    data class RetryableFailure(val reason: String) : WebhookSendResult()
    data class PermanentFailure(val reason: String) : WebhookSendResult()
}

/**
 * Shared singleton HTTPS client so TLS & connection pools are reused cleanly
 * with fast idle eviction (minimal radio & battery usage).
 */
object WebhookClient {

    /**
     * IPv4-First DNS (Anti-IPv6 Blackhole untuk WiFi/ISP Indonesia -> Cloudflare).
     * Selalu mencoba IPv4 lebih dulu (~150ms) dan fallback ke IPv6 hanya jika jaringan IPv6-only.
     */
    private val ipv4FirstDns = object : Dns {
        override fun lookup(hostname: String): List<InetAddress> {
            val all = Dns.SYSTEM.lookup(hostname)
            val v4 = all.filterIsInstance<Inet4Address>()
            val v6 = all.filterIsInstance<Inet6Address>()
            return if (v4.isNotEmpty()) v4 + v6 else all
        }
    }

    private val client: OkHttpClient by lazy {
        OkHttpClient.Builder()
            .dns(ipv4FirstDns)
            .connectTimeout(8, TimeUnit.SECONDS)
            .readTimeout(15, TimeUnit.SECONDS)
            .writeTimeout(12, TimeUnit.SECONDS)
            .followRedirects(false)
            .followSslRedirects(false)
            .connectionPool(ConnectionPool(2, 25, TimeUnit.SECONDS))
            .retryOnConnectionFailure(true)
            .build()
    }

    /**
     * Cek apakah respons webhook server menandakan pembayaran COCOK dengan invoice website.
     * - matched == true -> (true, invoiceCode)
     * - matched == false / ignored / duplicate -> (false, null) -> dibersihkan dari log lokal
     */
    fun parseMatchedInvoice(responseBody: String): Pair<Boolean, String?> {
        return runCatching {
            val json = JSONObject(responseBody)
            val matched = json.optBoolean("matched", false)
            val invoice = json.optString("invoiceCode", "").trim().ifEmpty { null }
            matched to invoice
        }.getOrDefault(false to null)
    }

    fun sendNotification(
        webhookUrl: String,
        apiKey: String,
        webhookSecret: String,
        item: NotificationQueueEntity
    ): WebhookSendResult {
        val jsonPayload = JSONObject().apply {
            put("event_id", item.eventId)
            put("package_name", item.packageName)
            put("title", item.title.take(180))
            put("message", item.message.take(500))
            put("amount", item.amount)
            put("occurred_at", item.occurredAtIso)
        }.toString()

        return postSignedJson(webhookUrl, apiKey, webhookSecret, jsonPayload)
    }

    fun sendPing(
        webhookUrl: String,
        apiKey: String,
        webhookSecret: String
    ): WebhookSendResult {
        val jsonPayload = JSONObject().apply {
            put("ping", true)
            put("event_id", "ping_${System.currentTimeMillis()}")
            put("package_name", "id.bloxfi.adminlistener")
        }.toString()

        return postSignedJson(webhookUrl, apiKey, webhookSecret, jsonPayload)
    }

    /**
     * 1-Klik Sync konfigurasi Multi-QR Merchant & daftar aplikasi pembayaran dari server BloxFi.
     */
    fun syncConfig(
        webhookUrl: String,
        apiKey: String,
        webhookSecret: String
    ): WebhookSendResult {
        val syncUrl = webhookUrl.trim().trimEnd('/') + "/sync"
        val jsonPayload = JSONObject().apply {
            put("action", "sync")
            put("package_name", "id.bloxfi.adminlistener")
        }.toString()

        return postSignedJson(syncUrl, apiKey, webhookSecret, jsonPayload)
    }

    private fun postSignedJson(
        webhookUrl: String,
        apiKey: String,
        webhookSecret: String,
        jsonPayload: String
    ): WebhookSendResult {
        val cleanUrl = webhookUrl.trim()
        if (!cleanUrl.startsWith("https://", ignoreCase = true)) {
            return WebhookSendResult.PermanentFailure("Webhook URL harus menggunakan HTTPS.")
        }
        if (apiKey.isBlank() || webhookSecret.isBlank()) {
            return WebhookSendResult.PermanentFailure("API Key atau Webhook Secret belum diisi.")
        }

        val timestamp = System.currentTimeMillis().toString()
        val signature = computeHmacSha256Hex(
            secret = webhookSecret,
            payload = "$timestamp.$jsonPayload"
        )

        var targetUrl = cleanUrl
        var hopCount = 0
        while (hopCount <= 2) {
            hopCount++
            val requestBody = jsonPayload.toRequestBody("application/json; charset=utf-8".toMediaType())
            val request = Request.Builder()
                .url(targetUrl)
                .post(requestBody)
                .addHeader("Content-Type", "application/json; charset=utf-8")
                .addHeader("x-api-key", apiKey)
                .addHeader("x-webhook-timestamp", timestamp)
                .addHeader("x-webhook-signature", signature)
                .build()

            var response: okhttp3.Response? = null
            try {
                response = client.newCall(request).execute()
                val code = response.code
                if (code in listOf(301, 302, 303, 307, 308)) {
                    val location = response.header("Location")?.trim().orEmpty()
                    response.close()
                    val resolved = targetUrl.toHttpUrlOrNull()?.resolve(location)
                    val curHost = targetUrl.toHttpUrlOrNull()?.host.orEmpty()
                    val nextHost = resolved?.host.orEmpty()
                    val sameRootDomain =
                        curHost.isNotEmpty() &&
                            nextHost.isNotEmpty() &&
                            resolved?.isHttps == true &&
                            (curHost == nextHost ||
                                curHost.removePrefix("www.") == nextHost.removePrefix("www."))
                    if (sameRootDomain && resolved != null) {
                        targetUrl = resolved.toString()
                        continue
                    }
                    return WebhookSendResult.PermanentFailure(
                        "Redirect ke host berbeda tidak diizinkan ($location). Gunakan URL https://bloxfi.id/api/webhooks/payment-notification."
                    )
                }

                val bodyStr = response.body?.string().orEmpty()
                val isSuccess = response.isSuccessful
                response.close()
                return when {
                    isSuccess -> WebhookSendResult.Success(bodyStr)
                    code in 400..499 && code != 429 ->
                        WebhookSendResult.PermanentFailure("HTTP $code: $bodyStr")
                    else ->
                        WebhookSendResult.RetryableFailure("HTTP $code: $bodyStr")
                }
            } catch (ex: Exception) {
                try { response?.close() } catch (_: Throwable) {}
                return WebhookSendResult.RetryableFailure(ex.message ?: "Network error")
            }
        }
        return WebhookSendResult.RetryableFailure("Terlalu banyak redirect URL webhook.")
    }

    fun computeHmacSha256Hex(secret: String, payload: String): String {
        val mac = Mac.getInstance("HmacSHA256")
        val secretKey = SecretKeySpec(secret.toByteArray(StandardCharsets.UTF_8), "HmacSHA256")
        mac.init(secretKey)
        val digest = mac.doFinal(payload.toByteArray(StandardCharsets.UTF_8))
        return digest.joinToString("") { "%02x".format(it) }
    }
}

package id.bloxfi.adminlistener.service

import android.app.Notification
import android.content.ComponentName
import android.os.Build
import android.os.Bundle
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import id.bloxfi.adminlistener.data.AppDatabase
import id.bloxfi.adminlistener.data.ListenerPreferences
import id.bloxfi.adminlistener.data.ListenerRuntimeState
import id.bloxfi.adminlistener.data.NotificationQueueEntity
import id.bloxfi.adminlistener.network.WebhookClient
import id.bloxfi.adminlistener.network.WebhookSendResult
import id.bloxfi.adminlistener.parser.PaymentAmountParser
import id.bloxfi.adminlistener.worker.UploadNotificationWorker
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch
import java.nio.charset.StandardCharsets
import java.security.MessageDigest
import java.time.Instant
import java.time.ZoneOffset
import java.time.format.DateTimeFormatter
import java.util.Locale

/**
 * Battery-optimized, 100% event-driven NotificationListenerService:
 * - Zero polling, zero WakeLocks, zero foreground service loops.
 * - Uses shared singleton ListenerPreferences (zero stale cache across Activity/Service).
 * - Immediately dispatches accepted notifications over OkHttp with WorkManager retry fallback.
 */
class PaymentNotificationListener : NotificationListenerService() {

    private val serviceScope = CoroutineScope(SupervisorJob() + Dispatchers.IO)

    override fun onListenerConnected() {
        super.onListenerConnected()
        ListenerPreferences.getInstance(applicationContext)
        ListenerRuntimeState.markServiceBound(true)
    }

    override fun onListenerDisconnected() {
        ListenerRuntimeState.markServiceBound(false)
        super.onListenerDisconnected()
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
            runCatching {
                requestRebind(ComponentName(applicationContext, PaymentNotificationListener::class.java))
            }
        }
    }

    override fun onNotificationPosted(sbn: StatusBarNotification?) {
        if (sbn == null) return
        val packageName = sbn.packageName?.trim().orEmpty()
        if (packageName.isEmpty() ||
            packageName == "android" ||
            packageName == "com.android.systemui" ||
            packageName == applicationContext.packageName
        ) {
            return
        }

        val prefs = ListenerPreferences.getInstance(applicationContext)
        if (!prefs.listenerEnabled) return

        // Smart Hybrid Battery-Saver Early-Drop (< 0.1ms):
        // Langsung buang notifikasi aplikasi non-pembayaran (WA, IG, TikTok, vivo/iQOO/MIUI system, Game)
        // sebelum menyentuh Bundle/Regex/DB. Aplikasi merchant/bank baru tetap bisa ditangkap Smart Auto-Detect!
        val isMonitored = prefs.monitoredPackages.contains(packageName)
        if (!isMonitored && (!prefs.smartAutoDetect || isExcludedNonPaymentApp(packageName))) {
            return
        }

        ListenerRuntimeState.markServiceBound(true)
        ListenerRuntimeState.incrementRawNotificationsSeen()

        val notification = sbn.notification ?: return
        val flags = notification.flags

        // Skip persistent ongoing alerts (calls, media, downloads, charging, GPS)
        if ((flags and Notification.FLAG_ONGOING_EVENT) != 0) return

        val cat = notification.category
        if (cat == Notification.CATEGORY_PROGRESS ||
            cat == Notification.CATEGORY_TRANSPORT ||
            cat == Notification.CATEGORY_SYSTEM ||
            cat == Notification.CATEGORY_SERVICE ||
            cat == Notification.CATEGORY_ALARM ||
            cat == Notification.CATEGORY_CALL
        ) {
            return
        }

        val extras = notification.extras ?: Bundle.EMPTY
        val title = extractTitle(extras)
        val message = extractFullMessage(extras, notification.tickerText)
        if (title.isBlank() && message.isBlank()) return

        val amount = PaymentAmountParser.extractRupiahAmount(title, message)

        // Group summary alerts are only skipped if they do NOT carry an explicit payment nominal
        if ((flags and Notification.FLAG_GROUP_SUMMARY) != 0 && amount == null) {
            return
        }

        val smartAutoAccepted = !isMonitored &&
            prefs.smartAutoDetect &&
            !isExcludedNonPaymentApp(packageName) &&
            amount != null &&
            PaymentAmountParser.isStrongPaymentNotification(title, message)

        if (!isMonitored && !smartAutoAccepted) {
            if (!isExcludedNonPaymentApp(packageName) && looksLikeCurrencyHint(title, message)) {
                prefs.recordDiagnostic(
                    packageName = packageName,
                    titlePreview = "$title: $message",
                    decision = "DIABAIKAN: package belum dicentang & format belum dikenali Smart Filter"
                )
            }
            return
        }

        if (!PaymentAmountParser.isIncomingPaymentNotification(title, message)) {
            prefs.recordDiagnostic(
                packageName = packageName,
                titlePreview = "$title: $message",
                decision = "DIABAIKAN: bukan notifikasi pembayaran masuk ($packageName)"
            )
            return
        }

        if (amount == null) {
            prefs.recordDiagnostic(
                packageName = packageName,
                titlePreview = "$title: $message",
                decision = "DIABAIKAN: nominal Rp tidak terbaca"
            )
            return
        }

        val postTimeMs = if (sbn.postTime > 0L) sbn.postTime else System.currentTimeMillis()
        val occurredAtIso = DateTimeFormatter.ISO_INSTANT
            .withZone(ZoneOffset.UTC)
            .format(Instant.ofEpochMilli(postTimeMs))

        val eventId = buildDeterministicEventId(
            packageName = packageName,
            postTimeMs = postTimeMs,
            amount = amount,
            title = title,
            message = message
        )

        val entity = NotificationQueueEntity(
            eventId = eventId,
            packageName = packageName,
            title = title.take(180),
            message = message.take(500),
            amount = amount,
            occurredAtIso = occurredAtIso,
            status = "PENDING"
        )

        val detectTag = if (smartAutoAccepted) "AUTO-TERDETEKSI" else "DITERIMA"
        prefs.recordDiagnostic(
            packageName = packageName,
            titlePreview = "$title: $message",
            decision = "$detectTag (Rp $amount) -> memproses ke server"
        )

        serviceScope.launch {
            val dao = AppDatabase.getInstance(applicationContext).notificationQueueDao()
            val insertedId = dao.insertIgnore(entity)
            if (insertedId <= 0L) return@launch

            val savedEntity = entity.copy(id = insertedId)
            val url = prefs.webhookUrl
            val key = prefs.apiKey
            val secret = prefs.webhookSecret

            if (key.isBlank() || secret.isBlank()) {
                dao.markFailed(insertedId, "API Key atau Webhook Secret belum diisi di tab Webhook.")
                UploadNotificationWorker.enqueueFlush(applicationContext)
                return@launch
            }

            when (
                val res = WebhookClient.sendNotification(
                    webhookUrl = url,
                    apiKey = key,
                    webhookSecret = secret,
                    item = savedEntity
                )
            ) {
                is WebhookSendResult.Success -> {
                    val (matched, invoiceCode) = WebhookClient.parseMatchedInvoice(res.responseBody)
                    if (matched) {
                        val label = if (!invoiceCode.isNullOrBlank()) {
                            "Invoice $invoiceCode · PAID"
                        } else {
                            res.responseBody.take(300)
                        }
                        dao.markSent(insertedId, label)
                    } else {
                        // Bukan transaksi invoice website bloxfi.id -> hapus agar log HP tetap bersih!
                        dao.deleteById(insertedId)
                    }
                }
                is WebhookSendResult.PermanentFailure -> {
                    dao.markFailed(insertedId, res.reason.take(300))
                }
                is WebhookSendResult.RetryableFailure -> {
                    dao.markFailed(insertedId, res.reason.take(300))
                    UploadNotificationWorker.enqueueFlush(applicationContext)
                }
            }
        }
    }

    override fun onDestroy() {
        ListenerRuntimeState.markServiceBound(false)
        super.onDestroy()
        serviceScope.cancel()
    }

    companion object {
        private val EXCLUDED_NON_PAYMENT_PREFIXES = listOf(
            "com.android.",
            "com.google.android.",
            "com.samsung.android.",
            "com.sec.android.",
            "com.miui.",
            "com.coloros.",
            "com.oplus.",
            "com.vivo.",
            "com.iqoo.",
            "com.bbk.",
            "com.whatsapp",
            "org.telegram",
            "com.discord",
            "com.instagram",
            "com.facebook",
            "com.twitter",
            "com.zhiliaoapp",
            "com.ss.android.ugc"
        )

        private fun isExcludedNonPaymentApp(packageName: String): Boolean {
            val lower = packageName.lowercase(Locale.ROOT)
            return EXCLUDED_NON_PAYMENT_PREFIXES.any { lower.startsWith(it) }
        }

        private fun extractTitle(extras: Bundle): String {
            val candidates = listOf(
                extras.getCharSequence(Notification.EXTRA_TITLE),
                extras.getCharSequence(Notification.EXTRA_TITLE_BIG),
                extras.getCharSequence(Notification.EXTRA_CONVERSATION_TITLE)
            )
            for (c in candidates) {
                val s = c?.toString().orEmpty().trim()
                if (s.isNotEmpty()) return s
            }
            return ""
        }

        private fun extractFullMessage(extras: Bundle, tickerText: CharSequence?): String {
            val parts = linkedSetOf<String>()
            val bigText = extras.getCharSequence(Notification.EXTRA_BIG_TEXT)?.toString().orEmpty().trim()
            val shortText = extras.getCharSequence(Notification.EXTRA_TEXT)?.toString().orEmpty().trim()
            val subText = extras.getCharSequence(Notification.EXTRA_SUB_TEXT)?.toString().orEmpty().trim()
            val infoText = extras.getCharSequence(Notification.EXTRA_INFO_TEXT)?.toString().orEmpty().trim()
            val summaryText = extras.getCharSequence(Notification.EXTRA_SUMMARY_TEXT)?.toString().orEmpty().trim()
            val textLines = extras.getCharSequenceArray(Notification.EXTRA_TEXT_LINES)

            if (bigText.isNotEmpty()) parts.add(bigText)
            if (shortText.isNotEmpty() && !bigText.contains(shortText)) parts.add(shortText)
            if (!textLines.isNullOrEmpty()) {
                for (line in textLines) {
                    val s = line?.toString().orEmpty().trim()
                    if (s.isNotEmpty()) parts.add(s)
                }
            }
            // Android 15/16 MessagingStyle EXTRA_MESSAGES support
            @Suppress("DEPRECATION")
            val msgParcelables = extras.getParcelableArray(Notification.EXTRA_MESSAGES)
            if (!msgParcelables.isNullOrEmpty()) {
                for (item in msgParcelables) {
                    val b = item as? Bundle ?: continue
                    val msgText = b.getCharSequence("text")?.toString().orEmpty().trim()
                    if (msgText.isNotEmpty()) parts.add(msgText)
                }
            }
            if (subText.isNotEmpty()) parts.add(subText)
            if (infoText.isNotEmpty()) parts.add(infoText)
            if (summaryText.isNotEmpty()) parts.add(summaryText)
            if (parts.isEmpty() && !tickerText.isNullOrBlank()) {
                parts.add(tickerText.toString().trim())
            }
            return parts.joinToString("\n").trim()
        }

        private fun looksLikeCurrencyHint(title: String, message: String): Boolean {
            val lower = "$title $message".lowercase(Locale("id", "ID"))
            return (lower.contains("rp") || lower.contains("idr")) &&
                (lower.contains("qris") ||
                    lower.contains("pembayaran") ||
                    lower.contains("bayar") ||
                    lower.contains("transfer") ||
                    lower.contains("berhasil") ||
                    lower.contains("diterima") ||
                    lower.contains("masuk") ||
                    lower.contains("transaksi"))
        }

        private fun buildDeterministicEventId(
            packageName: String,
            postTimeMs: Long,
            amount: Long,
            title: String,
            message: String
        ): String {
            val raw = "$packageName|${postTimeMs / 15_000L}|$amount|$title|$message"
            val digest = MessageDigest.getInstance("SHA-256")
                .digest(raw.toByteArray(StandardCharsets.UTF_8))
            return "and_" + digest.take(16).joinToString("") { "%02x".format(it) }
        }
    }
}

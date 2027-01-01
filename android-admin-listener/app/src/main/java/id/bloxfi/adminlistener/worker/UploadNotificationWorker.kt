package id.bloxfi.adminlistener.worker

import android.content.Context
import androidx.work.BackoffPolicy
import androidx.work.Constraints
import androidx.work.CoroutineWorker
import androidx.work.ExistingWorkPolicy
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import id.bloxfi.adminlistener.data.AppDatabase
import id.bloxfi.adminlistener.data.ListenerPreferences
import id.bloxfi.adminlistener.network.WebhookClient
import id.bloxfi.adminlistener.network.WebhookSendResult
import java.util.concurrent.TimeUnit

class UploadNotificationWorker(
    appContext: Context,
    params: WorkerParameters
) : CoroutineWorker(appContext, params) {

    override suspend fun doWork(): Result {
        val prefs = ListenerPreferences.getInstance(applicationContext)
        val dao = AppDatabase.getInstance(applicationContext).notificationQueueDao()

        val items = dao.getRetryableNotifications()
        if (items.isEmpty()) return Result.success()

        val url = prefs.webhookUrl
        val key = prefs.apiKey
        val secret = prefs.webhookSecret

        var hasRetryableFailure = false

        for (item in items) {
            if (item.retryCount >= 8) continue
            when (
                val res = WebhookClient.sendNotification(
                    webhookUrl = url,
                    apiKey = key,
                    webhookSecret = secret,
                    item = item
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
                        dao.markSent(item.id, label)
                    } else {
                        // Pembayaran bukan dari invoice website bloxfi.id -> bersihkan dari antrean lokal
                        dao.deleteById(item.id)
                    }
                }
                is WebhookSendResult.PermanentFailure -> {
                    dao.markFailed(item.id, res.reason.take(300))
                }
                is WebhookSendResult.RetryableFailure -> {
                    dao.markFailed(item.id, res.reason.take(300))
                    hasRetryableFailure = true
                }
            }
        }

        // Clean sent audit logs older than 14 days
        val cutoff = System.currentTimeMillis() - 14L * 24L * 60L * 60L * 1000L
        dao.pruneOldSent(cutoff)

        return if (hasRetryableFailure) Result.retry() else Result.success()
    }

    companion object {
        private const val UNIQUE_WORK_NAME = "bloxfi_upload_payment_notifications"

        fun enqueueFlush(context: Context, forceReplace: Boolean = false) {
            val constraints = Constraints.Builder()
                .setRequiredNetworkType(NetworkType.CONNECTED)
                .build()

            val request = OneTimeWorkRequestBuilder<UploadNotificationWorker>()
                .setConstraints(constraints)
                .setBackoffCriteria(
                    BackoffPolicy.EXPONENTIAL,
                    30,
                    TimeUnit.SECONDS
                )
                .build()

            WorkManager.getInstance(context.applicationContext)
                .enqueueUniqueWork(
                    UNIQUE_WORK_NAME,
                    if (forceReplace) ExistingWorkPolicy.REPLACE else ExistingWorkPolicy.APPEND_OR_REPLACE,
                    request
                )
        }
    }
}

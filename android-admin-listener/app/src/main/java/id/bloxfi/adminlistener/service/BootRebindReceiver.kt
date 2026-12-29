package id.bloxfi.adminlistener.service

import android.content.BroadcastReceiver
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.os.Build
import android.service.notification.NotificationListenerService

/**
 * Otomatis meminta Android (8 s/d 16, termasuk iQOO/vivo FuntouchOS, Xiaomi, OPPO, Samsung)
 * menghubungkan ulang NotificationListenerService setelah HP restart atau update APK.
 */
class BootRebindReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent?) {
        val action = intent?.action ?: return
        if (
            action == Intent.ACTION_BOOT_COMPLETED ||
            action == Intent.ACTION_MY_PACKAGE_REPLACED ||
            action == "android.intent.action.QUICKBOOT_POWERON"
        ) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                runCatching {
                    NotificationListenerService.requestRebind(
                        ComponentName(context.applicationContext, PaymentNotificationListener::class.java)
                    )
                }
            }
        }
    }
}

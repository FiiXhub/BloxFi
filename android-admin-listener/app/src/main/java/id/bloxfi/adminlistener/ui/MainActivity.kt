package id.bloxfi.adminlistener.ui

import android.content.ActivityNotFoundException
import android.content.ClipboardManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.PowerManager
import android.provider.Settings
import android.service.notification.NotificationListenerService
import android.text.TextUtils
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.BatteryChargingFull
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.ContentPaste
import androidx.compose.material.icons.rounded.DarkMode
import androidx.compose.material.icons.rounded.Delete
import androidx.compose.material.icons.rounded.ErrorOutline
import androidx.compose.material.icons.rounded.LightMode
import androidx.compose.material.icons.rounded.NotificationsActive
import androidx.compose.material.icons.rounded.NotificationsOff
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Settings
import androidx.compose.material.icons.rounded.Shield
import androidx.compose.material.icons.rounded.Smartphone
import androidx.compose.material.icons.rounded.Visibility
import androidx.compose.material.icons.rounded.VisibilityOff
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Checkbox
import androidx.compose.material3.CheckboxDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ElevatedCard
import androidx.compose.material3.FilledTonalButton
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedCard
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import id.bloxfi.adminlistener.R
import id.bloxfi.adminlistener.data.AppDatabase
import id.bloxfi.adminlistener.data.ListenerPreferences
import id.bloxfi.adminlistener.data.ListenerRuntimeState
import id.bloxfi.adminlistener.data.NotificationQueueEntity
import id.bloxfi.adminlistener.network.WebhookClient
import id.bloxfi.adminlistener.network.WebhookSendResult
import id.bloxfi.adminlistener.service.PaymentNotificationListener
import id.bloxfi.adminlistener.worker.UploadNotificationWorker
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.text.NumberFormat
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

private val PACKAGE_NAME_REGEX = Regex("^[a-zA-Z0-9_.]{3,120}$")

class MainActivity : ComponentActivity() {

    private var deepLinkUriState by mutableStateOf<String?>(null)

    override fun onCreate(savedInstanceState: Bundle?) {
        enableEdgeToEdge()
        super.onCreate(savedInstanceState)
        handleIncomingIntent(intent)
        setContent {
            val prefs = remember { ListenerPreferences.getInstance(this) }
            var themeMode by remember { mutableStateOf(prefs.themeMode) }

            BloxFiTheme(themeMode = themeMode) {
                AdminListenerDashboard(
                    incomingPairingRaw = deepLinkUriState,
                    onConsumePairing = { deepLinkUriState = null },
                    themeMode = themeMode,
                    onChangeThemeMode = { next ->
                        themeMode = next
                        prefs.themeMode = next
                    }
                )
            }
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        handleIncomingIntent(intent)
    }

    private fun handleIncomingIntent(intent: Intent?) {
        val data: Uri = intent?.data ?: return
        if (data.scheme.equals("bloxfi-pair", ignoreCase = true)) {
            deepLinkUriState = data.toString()
        }
    }
}

private fun isNotificationServiceEnabled(context: Context): Boolean {
    val pkgName = context.packageName
    val flat = Settings.Secure.getString(context.contentResolver, "enabled_notification_listeners")
    if (!TextUtils.isEmpty(flat)) {
        val names = flat.split(":")
        for (name in names) {
            val cn = ComponentName.unflattenFromString(name)
            if (cn != null && TextUtils.equals(pkgName, cn.packageName)) {
                return true
            }
        }
    }
    return false
}

private fun isIgnoringBatteryOptimizations(context: Context): Boolean {
    val pm = context.getSystemService(Context.POWER_SERVICE) as? PowerManager ?: return false
    return pm.isIgnoringBatteryOptimizations(context.packageName)
}

private fun openSystemSettingsSafely(context: Context, action: String) {
    try {
        context.startActivity(Intent(action))
    } catch (_: ActivityNotFoundException) {
        val fallback = Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS).apply {
            data = Uri.fromParts("package", context.packageName, null)
        }
        runCatching { context.startActivity(fallback) }
    }
}

private fun requestListenerRebindIfPermitted(context: Context) {
    if (isNotificationServiceEnabled(context) && Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
        runCatching {
            NotificationListenerService.requestRebind(
                ComponentName(context.applicationContext, PaymentNotificationListener::class.java)
            )
        }
    }
}

private fun forceToggleListenerComponentRebind(context: Context) {
    val appCtx = context.applicationContext
    val cn = ComponentName(appCtx, PaymentNotificationListener::class.java)
    val pm = appCtx.packageManager
    runCatching {
        pm.setComponentEnabledSetting(
            cn,
            PackageManager.COMPONENT_ENABLED_STATE_DISABLED,
            PackageManager.DONT_KILL_APP
        )
        pm.setComponentEnabledSetting(
            cn,
            PackageManager.COMPONENT_ENABLED_STATE_ENABLED,
            PackageManager.DONT_KILL_APP
        )
    }
    requestListenerRebindIfPermitted(appCtx)
}

private fun formatDiagnosticTime(timeMs: Long): String {
    if (timeMs <= 0L) return "-"
    return runCatching {
        SimpleDateFormat("HH:mm:ss", Locale("id", "ID")).format(Date(timeMs))
    }.getOrDefault("-")
}

@Composable
fun AdminListenerDashboard(
    incomingPairingRaw: String?,
    onConsumePairing: () -> Unit,
    themeMode: String,
    onChangeThemeMode: (String) -> Unit
) {
    val context = LocalContext.current
    val cs = MaterialTheme.colorScheme
    val statusColors = LocalBloxFiStatusColors.current
    val scope = rememberCoroutineScope()
    val prefs = remember { ListenerPreferences.getInstance(context) }
    val dao = remember { AppDatabase.getInstance(context).notificationQueueDao() }

    // Lifecycle-aware UI collection: stops only UI rendering when screen is closed;
    // PaymentNotificationListener OS service keeps running 24/7 in the background!
    val logs by dao.observeRecentLogs().collectAsStateWithLifecycle(initialValue = emptyList())
    val selectedPackages by prefs.monitoredPackagesFlow.collectAsStateWithLifecycle()
    val diagnostics by prefs.diagnosticsFlow.collectAsStateWithLifecycle()
    val isServiceBound by ListenerRuntimeState.isServiceBound.collectAsStateWithLifecycle()
    val rawNotificationsSeen by ListenerRuntimeState.rawNotificationsSeen.collectAsStateWithLifecycle()

    var selectedTab by remember { mutableIntStateOf(0) }
    var hasListenerPermission by remember { mutableStateOf(isNotificationServiceEnabled(context)) }
    var batteryUnrestricted by remember { mutableStateOf(isIgnoringBatteryOptimizations(context)) }
    var listenerEnabled by remember { mutableStateOf(prefs.listenerEnabled) }
    var smartAutoDetect by remember { mutableStateOf(prefs.smartAutoDetect) }
    var webhookUrl by remember { mutableStateOf(prefs.webhookUrl) }
    var apiKey by remember { mutableStateOf(prefs.apiKey) }
    var webhookSecret by remember { mutableStateOf(prefs.webhookSecret) }
    var customPackageInput by remember { mutableStateOf("") }
    var showKeysPlain by remember { mutableStateOf(false) }
    var testingWebhook by remember { mutableStateOf(false) }
    var syncingServer by remember { mutableStateOf(false) }
    var activeMerchantName by remember { mutableStateOf(prefs.activeMerchantName) }
    var activeAcquirerName by remember { mutableStateOf(prefs.activeAcquirerName) }
    var activeMerchantCity by remember { mutableStateOf(prefs.activeMerchantCity) }
    var syncedMerchantCount by remember { mutableIntStateOf(prefs.syncedMerchantCount) }
    var statusBanner by remember { mutableStateOf<Pair<Boolean, String>?>(null) }
    val isConfigured = apiKey.isNotBlank() && webhookSecret.isNotBlank()

    fun syncFromServer() {
        if (!isConfigured || syncingServer) return
        syncingServer = true
        scope.launch {
            val res = withContext(Dispatchers.IO) {
                WebhookClient.syncConfig(
                    webhookUrl = webhookUrl,
                    apiKey = apiKey,
                    webhookSecret = webhookSecret
                )
            }
            syncingServer = false
            when (res) {
                is WebhookSendResult.Success -> {
                    runCatching {
                        val root = JSONObject(res.responseBody)
                        val pkgArr = root.optJSONArray("monitoredPackages")
                        if (pkgArr != null && pkgArr.length() > 0) {
                            val pkgs = mutableSetOf<String>()
                            for (i in 0 until pkgArr.length()) {
                                val p = pkgArr.optString(i).trim()
                                if (p.isNotEmpty()) pkgs.add(p)
                            }
                            if (pkgs.isNotEmpty()) {
                                prefs.monitoredPackages = pkgs
                            }
                        }
                        val activeObj = root.optJSONObject("activeMerchant")
                        val merchantsArr = root.optJSONArray("merchants")
                        val count = merchantsArr?.length() ?: 0
                        prefs.syncedMerchantCount = count
                        syncedMerchantCount = count
                        if (activeObj != null) {
                            val mName = activeObj.optString("merchantName", "")
                            val aName = activeObj.optString("acquirerName", "")
                            val mCity = activeObj.optString("merchantCity", "")
                            prefs.activeMerchantName = mName
                            prefs.activeAcquirerName = aName
                            prefs.activeMerchantCity = mCity
                            activeMerchantName = mName
                            activeAcquirerName = aName
                            activeMerchantCity = mCity
                        }
                        prefs.lastSyncedAt = root.optString("syncedAt", "")
                        statusBanner = true to "Sinkronisasi BloxFi berhasil! ${if (activeMerchantName.isNotBlank()) "QR Aktif: $activeAcquirerName · $activeMerchantName" else "Daftar aplikasi diperbarui."}"
                    }.onFailure {
                        statusBanner = true to "Terhubung ke BloxFi, pengaturan berhasil disinkronkan."
                    }
                }
                is WebhookSendResult.PermanentFailure -> {
                    statusBanner = false to "Gagal Sync: ${res.reason}"
                }
                is WebhookSendResult.RetryableFailure -> {
                    statusBanner = false to "Jaringan Sibuk: ${res.reason}"
                }
            }
        }
    }

    // Safe side-effect consumption for 1-tap deep-link pairing
    LaunchedEffect(incomingPairingRaw) {
        val raw = incomingPairingRaw
        if (!raw.isNullOrBlank()) {
            val parsed = ListenerPreferences.parsePairingInput(raw)
            if (parsed != null) {
                prefs.applyPairing(parsed)
                webhookUrl = prefs.webhookUrl
                apiKey = prefs.apiKey
                webhookSecret = prefs.webhookSecret
                listenerEnabled = true
                requestListenerRebindIfPermitted(context)
                UploadNotificationWorker.enqueueFlush(context, forceReplace = true)
                statusBanner = true to "Pairing 1-klik berhasil! Kredensial & aplikasi terpantau langsung tersimpan."
            } else {
                statusBanner = false to "Link pairing tidak lengkap atau formatnya tidak dikenali."
            }
            onConsumePairing()
        }
    }

    val lifecycleOwner = LocalLifecycleOwner.current
    DisposableEffect(lifecycleOwner) {
        val observer = LifecycleEventObserver { _, event ->
            if (event == Lifecycle.Event.ON_RESUME) {
                val granted = isNotificationServiceEnabled(context)
                hasListenerPermission = granted
                batteryUnrestricted = isIgnoringBatteryOptimizations(context)
                if (granted && !ListenerRuntimeState.isServiceBound.value) {
                    requestListenerRebindIfPermitted(context)
                }
            }
        }
        lifecycleOwner.lifecycle.addObserver(observer)
        onDispose { lifecycleOwner.lifecycle.removeObserver(observer) }
    }

    val idrFormatter = remember { NumberFormat.getCurrencyInstance(Locale("id", "ID")) }
    val sentCount = remember(logs) { logs.count { it.status == "SENT" } }
    val queuedOrFailedCount = remember(logs) { logs.count { it.status != "SENT" } }
    val totalVerifiedAmount = remember(logs) {
        logs.filter { it.status == "SENT" }.sumOf { it.amount }
    }

    fun applyClipboardPairing() {
        val cm = context.getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager
        val clip = cm?.primaryClip?.getItemAt(0)?.coerceToText(context)?.toString().orEmpty()
        val parsed = ListenerPreferences.parsePairingInput(clip)
        if (parsed == null) {
            statusBanner = false to "Clipboard tidak berisi kode pairing BloxFi. Salin dulu dari Panel Admin BloxFi."
            return
        }
        prefs.applyPairing(parsed)
        webhookUrl = prefs.webhookUrl
        apiKey = prefs.apiKey
        webhookSecret = prefs.webhookSecret
        listenerEnabled = true
        requestListenerRebindIfPermitted(context)
        UploadNotificationWorker.enqueueFlush(context, forceReplace = true)
        statusBanner = true to "Kunci API, HMAC Secret & daftar aplikasi berhasil diisi otomatis dari clipboard!"
    }

    Scaffold(
        containerColor = Color.Transparent,
        bottomBar = {
            Surface(
                color = if (statusColors.isDark) Color(0xFF0D162B) else Color(0xFFFFFFFF),
                shadowElevation = 10.dp,
                border = BorderStroke(
                    1.dp,
                    if (statusColors.isDark) Color(0xFF1E2D4D) else Color(0xFFD5E3FF)
                ),
                shape = RoundedCornerShape(topStart = 24.dp, topEnd = 24.dp)
            ) {
                NavigationBar(
                    containerColor = Color.Transparent,
                    tonalElevation = 0.dp
                ) {
                    val tabs = listOf(
                        "Ringkasan" to Icons.Rounded.Shield,
                        "Riwayat" to Icons.Rounded.NotificationsActive,
                        "Aplikasi" to Icons.Rounded.Smartphone,
                        "Webhook" to Icons.Rounded.Settings
                    )
                    tabs.forEachIndexed { idx, (label, icon) ->
                        NavigationBarItem(
                            selected = selectedTab == idx,
                            onClick = { selectedTab = idx },
                            icon = { Icon(imageVector = icon, contentDescription = label) },
                            label = {
                                Text(
                                    text = label,
                                    style = MaterialTheme.typography.labelSmall,
                                    fontWeight = if (selectedTab == idx) FontWeight.ExtraBold else FontWeight.Medium
                                )
                            },
                            colors = NavigationBarItemDefaults.colors(
                                selectedIconColor = Color.White,
                                selectedTextColor = cs.primary,
                                indicatorColor = cs.primary,
                                unselectedIconColor = cs.onSurfaceVariant,
                                unselectedTextColor = cs.onSurfaceVariant
                            )
                        )
                    }
                }
            }
        }
    ) { padding ->
        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(
                    brush = Brush.verticalGradient(
                        colors = if (statusColors.isDark) {
                            listOf(Color(0xFF060B17), Color(0xFF0B1429), Color(0xFF0A1022))
                        } else {
                            listOf(Color(0xFFE4EDFF), Color(0xFFF0F5FF), Color(0xFFE6ECFF))
                        }
                    )
                )
        ) {
            LazyColumn(
                modifier = Modifier
                    .fillMaxSize()
                    .statusBarsPadding()
                    .padding(padding),
                contentPadding = PaddingValues(16.dp),
                verticalArrangement = Arrangement.spacedBy(14.dp)
            ) {
            // Top BloxFi Brand Material 3 Header Card
            item {
                BloxFiHeaderCard(
                    hasPermission = hasListenerPermission,
                    isServiceBound = isServiceBound,
                    isConfigured = isConfigured,
                    listenerEnabled = listenerEnabled,
                    themeMode = themeMode,
                    onCycleTheme = {
                        val next = when (themeMode) {
                            "SYSTEM" -> "DARK"
                            "DARK" -> "LIGHT"
                            else -> "SYSTEM"
                        }
                        onChangeThemeMode(next)
                    }
                )
            }

            if (statusBanner != null) {
                val (ok, msg) = statusBanner!!
                item {
                    M3StatusBanner(
                        ok = ok,
                        title = if (ok) "Berhasil" else "Perhatian",
                        message = msg
                    )
                }
            }

            when (selectedTab) {
                // TAB 1: RINGKASAN & STATUS
                0 -> {
                    // Kartu Luxury Merchant QRIS Aktif + 1-Klik Sync dari BloxFi
                    item {
                        ElevatedCard(
                            shape = MaterialTheme.shapes.large,
                            colors = CardDefaults.elevatedCardColors(
                                containerColor = if (statusColors.isDark) Color(0xFF101D38) else Color(0xFFEEF4FF)
                            ),
                            elevation = CardDefaults.elevatedCardElevation(defaultElevation = 2.dp),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Column(
                                modifier = Modifier.padding(16.dp),
                                verticalArrangement = Arrangement.spacedBy(10.dp)
                            ) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Column(modifier = Modifier.weight(1f)) {
                                        Text(
                                            text = if (activeAcquirerName.isNotBlank()) activeAcquirerName.uppercase() else "MERCHANT QRIS AKTIF",
                                            style = MaterialTheme.typography.labelSmall,
                                            color = cs.primary
                                        )
                                        Text(
                                            text = if (activeMerchantName.isNotBlank()) activeMerchantName else "Belum Disinkronkan",
                                            style = MaterialTheme.typography.titleMedium,
                                            color = cs.onSurface
                                        )
                                        Text(
                                            text = if (activeMerchantName.isNotBlank()) {
                                                "${activeMerchantCity.ifBlank { "Indonesia" }} · $syncedMerchantCount QR tersimpan di bloxfi.id"
                                            } else {
                                                "Ketuk Sync agar merchant QR & daftar app otomatis masuk"
                                            },
                                            style = MaterialTheme.typography.bodySmall,
                                            color = cs.onSurfaceVariant
                                        )
                                    }
                                    FilledTonalButton(
                                        onClick = { syncFromServer() },
                                        enabled = isConfigured && !syncingServer,
                                        shape = RoundedCornerShape(12.dp),
                                        colors = ButtonDefaults.filledTonalButtonColors(
                                            containerColor = cs.primary,
                                            contentColor = Color.White
                                        )
                                    ) {
                                        if (syncingServer) {
                                            CircularProgressIndicator(
                                                modifier = Modifier.size(14.dp),
                                                strokeWidth = 2.dp,
                                                color = Color.White
                                            )
                                        } else {
                                            Icon(
                                                imageVector = Icons.Rounded.Refresh,
                                                contentDescription = "Sync",
                                                modifier = Modifier.size(16.dp)
                                            )
                                        }
                                        Spacer(Modifier.width(6.dp))
                                        Text("Sync", fontSize = 12.sp, fontWeight = FontWeight.Bold)
                                    }
                                }
                            }
                        }
                    }

                    item {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(12.dp)
                        ) {
                            M3BentoMetricCard(
                                modifier = Modifier.weight(1f),
                                label = "Auto-Verified",
                                value = "$sentCount Trx",
                                caption = idrFormatter.format(totalVerifiedAmount),
                                accent = statusColors.emerald
                            )
                            M3BentoMetricCard(
                                modifier = Modifier.weight(1f),
                                label = "Antrean / Gagal",
                                value = "$queuedOrFailedCount Trx",
                                caption = "${selectedPackages.size} app dipantau",
                                accent = if (queuedOrFailedCount > 0) statusColors.amber else cs.onSurfaceVariant
                            )
                        }
                    }

                    item {
                        M3BentoCard {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                                    modifier = Modifier.weight(1f)
                                ) {
                                    Box(
                                        modifier = Modifier
                                            .size(42.dp)
                                            .clip(RoundedCornerShape(12.dp))
                                            .background(
                                                if (hasListenerPermission) statusColors.emeraldContainer
                                                else cs.primaryContainer
                                            ),
                                        contentAlignment = Alignment.Center
                                    ) {
                                        Icon(
                                            imageVector = if (hasListenerPermission) {
                                                Icons.Rounded.NotificationsActive
                                            } else {
                                                Icons.Rounded.NotificationsOff
                                            },
                                            contentDescription = null,
                                            tint = if (hasListenerPermission) statusColors.emerald else cs.primary
                                        )
                                    }
                                    Column {
                                        Text(
                                            text = when {
                                                !hasListenerPermission -> "Izin Notifikasi Belum Aktif"
                                                isServiceBound -> "Pembaca Notifikasi 24 Jam Aktif"
                                                else -> "Izin Ada, Binder OS Perlu Rebind"
                                            },
                                            style = MaterialTheme.typography.titleMedium,
                                            color = cs.onSurface
                                        )
                                        Text(
                                            text = when {
                                                !hasListenerPermission -> "Aktifkan akses notifikasi agar pembaca pembayaran dapat berjalan."
                                                isServiceBound -> "OS Binder terhubung ($rawNotificationsSeen notifikasi dipantau sesi ini) · Event-Driven"
                                                else -> "Setelah update APK, ketuk 'Hubungkan Ulang Layanan OS' atau matikan-nyalakan izin di Settings."
                                            },
                                            style = MaterialTheme.typography.bodySmall,
                                            color = cs.onSurfaceVariant
                                        )
                                    }
                                }
                                Switch(
                                    checked = listenerEnabled,
                                    onCheckedChange = {
                                        listenerEnabled = it
                                        prefs.listenerEnabled = it
                                    },
                                    colors = SwitchDefaults.colors(
                                        checkedThumbColor = Color.White,
                                        checkedTrackColor = statusColors.emerald
                                    )
                                )
                            }

                            Spacer(modifier = Modifier.height(14.dp))

                            if (hasListenerPermission && !isServiceBound) {
                                FilledTonalButton(
                                    onClick = {
                                        forceToggleListenerComponentRebind(context)
                                        statusBanner = true to "Meminta Android menghubungkan ulang Layanan Notifikasi... Tunggu 2 detik. Jika masih belum hijau, ketuk 'Kelola Izin Akses Notifikasi' lalu matikan & nyalakan lagi izin BloxFi Admin."
                                    },
                                    modifier = Modifier.fillMaxWidth(),
                                    shape = MaterialTheme.shapes.small
                                ) {
                                    Icon(
                                        Icons.Rounded.Refresh,
                                        contentDescription = null,
                                        modifier = Modifier.size(16.dp)
                                    )
                                    Spacer(Modifier.width(8.dp))
                                    Text("Hubungkan Ulang Layanan OS (Rebind)", fontWeight = FontWeight.SemiBold)
                                }
                                Spacer(modifier = Modifier.height(8.dp))
                            }

                            Button(
                                onClick = {
                                    openSystemSettingsSafely(
                                        context,
                                        Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS
                                    )
                                },
                                modifier = Modifier.fillMaxWidth(),
                                shape = MaterialTheme.shapes.small,
                                colors = ButtonDefaults.buttonColors(
                                    containerColor = cs.primary,
                                    contentColor = cs.onPrimary
                                )
                            ) {
                                Text(
                                    text = if (hasListenerPermission) {
                                        "Kelola Izin Akses Notifikasi"
                                    } else {
                                        "Aktifkan Akses Notifikasi Sekarang"
                                    },
                                    fontWeight = FontWeight.SemiBold
                                )
                            }

                            Spacer(modifier = Modifier.height(8.dp))

                            OutlinedButton(
                                onClick = {
                                    val intent = Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS).apply {
                                        data = Uri.fromParts("package", context.packageName, null)
                                    }
                                    runCatching { context.startActivity(intent) }
                                },
                                modifier = Modifier.fillMaxWidth(),
                                shape = MaterialTheme.shapes.small,
                                border = BorderStroke(1.dp, cs.outline)
                            ) {
                                Text(
                                    text = "Info Aplikasi (Android 15/16 · Pengaturan Terbatas & Autostart)",
                                    fontSize = 11.sp,
                                    fontWeight = FontWeight.SemiBold,
                                    color = cs.primary
                                )
                            }
                        }
                    }

                    item {
                        M3BentoCard {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(10.dp)
                            ) {
                                Icon(
                                    imageVector = Icons.Rounded.BatteryChargingFull,
                                    contentDescription = null,
                                    tint = statusColors.emerald
                                )
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(
                                        text = "Optimasi Baterai Ultra-Hemat",
                                        style = MaterialTheme.typography.titleMedium,
                                        color = cs.onSurface
                                    )
                                    Text(
                                        text = if (batteryUnrestricted) {
                                            "Tidak dibatasi OS · Tanpa polling timer · Tetap aktif saat layar HP mati"
                                        } else {
                                            "Tidak memakai polling. Set baterai aplikasi ke 'Tanpa Pembatasan' agar Xiaomi/OPPO/vivo/Samsung tidak mematikan listener saat HP terkunci."
                                        },
                                        style = MaterialTheme.typography.bodySmall,
                                        color = cs.onSurfaceVariant
                                    )
                                }
                            }
                            if (!batteryUnrestricted) {
                                Spacer(modifier = Modifier.height(10.dp))
                                OutlinedButton(
                                    onClick = {
                                        openSystemSettingsSafely(
                                            context,
                                            Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS
                                        )
                                    },
                                    modifier = Modifier.fillMaxWidth(),
                                    shape = MaterialTheme.shapes.small
                                ) {
                                    Text("Buka Pengaturan Baterai Aplikasi")
                                }
                            }
                        }
                    }

                    if (!isConfigured) {
                        item {
                            M3BentoCard {
                                Text(
                                    text = "Hubungkan ke bloxfi.id (1-Klik)",
                                    style = MaterialTheme.typography.titleMedium,
                                    color = cs.onSurface
                                )
                                Spacer(modifier = Modifier.height(4.dp))
                                Text(
                                    text = "Buka Panel Admin di website BloxFi, klik 'Salin Kode Pairing 1-Klik', lalu tekan tombol ini tanpa mengetik API Key manual.",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = cs.onSurfaceVariant
                                )
                                Spacer(modifier = Modifier.height(10.dp))
                                FilledTonalButton(
                                    onClick = { applyClipboardPairing() },
                                    modifier = Modifier.fillMaxWidth(),
                                    shape = MaterialTheme.shapes.small
                                ) {
                                    Icon(
                                        Icons.Rounded.ContentPaste,
                                        contentDescription = null,
                                        modifier = Modifier.size(16.dp)
                                    )
                                    Spacer(Modifier.width(8.dp))
                                    Text("Tempel & Hubungkan Otomatis")
                                }
                            }
                        }
                    }
                }

                // TAB 2: RIWAYAT TRANSAKSI
                1 -> {
                    item {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column {
                                Text(
                                    text = "Log Pembayaran Masuk",
                                    style = MaterialTheme.typography.titleMedium,
                                    color = cs.onBackground
                                )
                                Text(
                                    text = "Khusus transaksi cocok dengan invoice bloxfi.id (${logs.size})",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = cs.onSurfaceVariant
                                )
                            }
                            OutlinedButton(
                                onClick = {
                                    statusBanner = true to "Mengirim ulang & menyaring antrean via IPv4..."
                                    scope.launch {
                                        val (matchedCnt, cleanedCnt, failedCnt) = withContext(Dispatchers.IO) {
                                            dao.resetAllFailedToPending()
                                            val pendingItems = dao.getRetryableNotifications()
                                            var m = 0
                                            var c = 0
                                            var f = 0
                                            val url = prefs.webhookUrl
                                            val key = prefs.apiKey
                                            val secret = prefs.webhookSecret
                                            for (item in pendingItems) {
                                                when (val res = WebhookClient.sendNotification(url, key, secret, item)) {
                                                    is WebhookSendResult.Success -> {
                                                        val (matched, invoiceCode) = WebhookClient.parseMatchedInvoice(res.responseBody)
                                                        if (matched) {
                                                            dao.markSent(
                                                                item.id,
                                                                if (!invoiceCode.isNullOrBlank()) "Invoice $invoiceCode · PAID" else res.responseBody.take(300)
                                                            )
                                                            m++
                                                        } else {
                                                            dao.deleteById(item.id)
                                                            c++
                                                        }
                                                    }
                                                    is WebhookSendResult.PermanentFailure -> {
                                                        dao.markFailed(item.id, res.reason.take(300))
                                                        f++
                                                    }
                                                    is WebhookSendResult.RetryableFailure -> {
                                                        dao.markFailed(item.id, res.reason.take(300))
                                                        f++
                                                    }
                                                }
                                            }
                                            if (f > 0) UploadNotificationWorker.enqueueFlush(context, forceReplace = true)
                                            Triple(m, c, f)
                                        }
                                        statusBanner = if (failedCnt == 0) {
                                            true to "Selesai! $matchedCnt invoice website terverifikasi, $cleanedCnt transaksi non-website dibersihkan."
                                        } else {
                                            false to "$matchedCnt terverifikasi, $cleanedCnt dibersihkan, $failedCnt gagal jaringan (dijadwalkan ulang)."
                                        }
                                    }
                                },
                                shape = MaterialTheme.shapes.small
                            ) {
                                Icon(
                                    Icons.Rounded.Refresh,
                                    contentDescription = null,
                                    modifier = Modifier.size(15.dp)
                                )
                                Spacer(Modifier.width(6.dp))
                                Text("Kirim Ulang", fontSize = 12.sp)
                            }
                        }
                    }

                    if (logs.isEmpty()) {
                        item {
                            M3BentoCard {
                                Text(
                                    text = "Belum ada notifikasi pembayaran tercatat.",
                                    style = MaterialTheme.typography.titleMedium,
                                    color = cs.onSurface
                                )
                                Spacer(Modifier.height(4.dp))
                                Text(
                                    text = "Begitu ada transfer QRIS masuk ke HP ini dari aplikasi tercentang, transaksi otomatis diproses meski aplikasi tidak dibuka.",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = cs.onSurfaceVariant
                                )
                            }
                        }
                    } else {
                        items(logs, key = { it.id }) { log ->
                            NotificationLogM3Card(log = log, idrFormatter = idrFormatter)
                        }
                    }
                }

                // TAB 3: APLIKASI DIPANTAU
                2 -> {
                    item {
                        M3BentoCard {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Column(modifier = Modifier.weight(1f).padding(end = 8.dp)) {
                                    Text(
                                        text = "Smart Filter App Pembayaran",
                                        style = MaterialTheme.typography.titleMedium,
                                        color = cs.onSurface
                                    )
                                    Text(
                                        text = "Otomatis mendeteksi notifikasi QRIS/e-wallet/bank bernominal Rp meskipun package baru belum tercentang (chat/WA/SMS tetap diabaikan).",
                                        style = MaterialTheme.typography.bodySmall,
                                        color = cs.onSurfaceVariant
                                    )
                                }
                                Switch(
                                    checked = smartAutoDetect,
                                    onCheckedChange = {
                                        smartAutoDetect = it
                                        prefs.smartAutoDetect = it
                                    },
                                    colors = SwitchDefaults.colors(
                                        checkedThumbColor = Color.White,
                                        checkedTrackColor = statusColors.emerald
                                    )
                                )
                            }
                        }
                    }

                    item {
                        M3BentoCard {
                            Text(
                                text = "Aplikasi Pembayaran yang Dipantau",
                                style = MaterialTheme.typography.titleMedium,
                                color = cs.onSurface
                            )
                            Spacer(modifier = Modifier.height(4.dp))
                            Text(
                                text = "Hanya notifikasi dari aplikasi tercentang yang diproses penuh. Aplikasi chat & sistem tetap dilewati seketika agar baterai hemat.",
                                style = MaterialTheme.typography.bodySmall,
                                color = cs.onSurfaceVariant
                            )
                            Spacer(modifier = Modifier.height(10.dp))

                            ListenerPreferences.PRESET_PACKAGES.forEach { (pkg, label) ->
                                val checked = selectedPackages.contains(pkg)
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .clip(RoundedCornerShape(10.dp))
                                        .clickable {
                                            val next = if (checked) selectedPackages - pkg else selectedPackages + pkg
                                            prefs.monitoredPackages = next
                                        }
                                        .padding(vertical = 4.dp),
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Checkbox(
                                        checked = checked,
                                        onCheckedChange = { isChecked ->
                                            val next = if (isChecked) selectedPackages + pkg else selectedPackages - pkg
                                            prefs.monitoredPackages = next
                                        },
                                        colors = CheckboxDefaults.colors(
                                            checkedColor = cs.primary,
                                            checkmarkColor = cs.onPrimary
                                        )
                                    )
                                    Column {
                                        Text(
                                            label,
                                            fontWeight = FontWeight.SemiBold,
                                            fontSize = 13.sp,
                                            color = cs.onSurface
                                        )
                                        Text(
                                            pkg,
                                            style = MaterialTheme.typography.labelSmall,
                                            color = cs.onSurfaceVariant
                                        )
                                    }
                                }
                            }

                            HorizontalDivider(
                                modifier = Modifier.padding(vertical = 10.dp),
                                color = cs.outlineVariant
                            )

                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.spacedBy(8.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                OutlinedTextField(
                                    value = customPackageInput,
                                    onValueChange = { customPackageInput = it },
                                    label = { Text("Package Name Tambahan") },
                                    placeholder = { Text("com.contoh.bank") },
                                    singleLine = true,
                                    modifier = Modifier.weight(1f)
                                )
                                Button(
                                    onClick = {
                                        val cleaned = customPackageInput.trim()
                                        if (!PACKAGE_NAME_REGEX.matches(cleaned)) {
                                            statusBanner = false to "Format package name tidak valid (contoh: id.co.bankmandiri.livin)."
                                            return@Button
                                        }
                                        val next = selectedPackages + cleaned
                                        prefs.monitoredPackages = next
                                        customPackageInput = ""
                                        requestListenerRebindIfPermitted(context)
                                        statusBanner = true to "Package $cleaned ditambahkan ke pemantauan."
                                    },
                                    shape = MaterialTheme.shapes.small,
                                    colors = ButtonDefaults.buttonColors(
                                        containerColor = cs.primary,
                                        contentColor = cs.onPrimary
                                    )
                                ) {
                                    Text("Tambah")
                                }
                            }
                        }
                    }

                    item {
                        M3BentoCard {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text(
                                    text = "Diagnostik Notifikasi Terakhir",
                                    style = MaterialTheme.typography.titleMedium,
                                    color = cs.onSurface,
                                    modifier = Modifier.weight(1f)
                                )
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    if (diagnostics.isNotEmpty()) {
                                        IconButton(
                                            onClick = { prefs.clearDiagnostics() }
                                        ) {
                                            Icon(
                                                imageVector = Icons.Rounded.Delete,
                                                contentDescription = "Hapus diagnostik",
                                                tint = cs.onSurfaceVariant,
                                                modifier = Modifier.size(18.dp)
                                            )
                                        }
                                    }
                                }
                            }
                            Text(
                                text = "Merekam 20 jejak notifikasi pembayaran terakhir agar Anda tahu alasan jika notifikasi GoPay/bank terlewati.",
                                style = MaterialTheme.typography.bodySmall,
                                color = cs.onSurfaceVariant
                            )
                            Spacer(modifier = Modifier.height(10.dp))

                            if (diagnostics.isEmpty()) {
                                Text(
                                    text = "Belum ada jejak notifikasi terbaru. Pastikan 'Akses Notifikasi' Android aktif di tab Ringkasan.",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = cs.onSurfaceVariant
                                )
                            } else {
                                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                    diagnostics.forEach { ev ->
                                        val accepted = ev.decision.startsWith("DITERIMA") || ev.decision.startsWith("AUTO-TERDETEKSI")
                                        val isAlreadyMonitored = selectedPackages.contains(ev.packageName)
                                        Surface(
                                            shape = RoundedCornerShape(10.dp),
                                            color = cs.surfaceVariant.copy(alpha = 0.45f),
                                            border = BorderStroke(1.dp, cs.outlineVariant),
                                            modifier = Modifier.fillMaxWidth()
                                        ) {
                                            Column(
                                                modifier = Modifier.padding(10.dp),
                                                verticalArrangement = Arrangement.spacedBy(4.dp)
                                            ) {
                                                Row(
                                                    modifier = Modifier.fillMaxWidth(),
                                                    horizontalArrangement = Arrangement.SpaceBetween,
                                                    verticalAlignment = Alignment.CenterVertically
                                                ) {
                                                    Text(
                                                        text = ev.packageName,
                                                        fontFamily = FontFamily.Monospace,
                                                        fontWeight = FontWeight.Bold,
                                                        fontSize = 11.sp,
                                                        color = cs.onSurface,
                                                        maxLines = 1,
                                                        overflow = TextOverflow.Ellipsis,
                                                        modifier = Modifier.weight(1f)
                                                    )
                                                    Text(
                                                        text = formatDiagnosticTime(ev.timeMs),
                                                        style = MaterialTheme.typography.labelSmall,
                                                        color = cs.onSurfaceVariant
                                                    )
                                                }
                                                if (ev.titlePreview.isNotBlank()) {
                                                    Text(
                                                        text = ev.titlePreview,
                                                        style = MaterialTheme.typography.bodySmall,
                                                        color = cs.onSurfaceVariant,
                                                        maxLines = 2,
                                                        overflow = TextOverflow.Ellipsis
                                                    )
                                                }
                                                Text(
                                                    text = ev.decision,
                                                    fontSize = 11.sp,
                                                    fontWeight = FontWeight.SemiBold,
                                                    color = if (accepted) statusColors.emerald else statusColors.amber
                                                )
                                                if (!isAlreadyMonitored && PACKAGE_NAME_REGEX.matches(ev.packageName)) {
                                                    Spacer(modifier = Modifier.height(2.dp))
                                                    FilledTonalButton(
                                                        onClick = {
                                                            val next = selectedPackages + ev.packageName
                                                            prefs.monitoredPackages = next
                                                            requestListenerRebindIfPermitted(context)
                                                            statusBanner = true to "Package ${ev.packageName} sekarang dipantau otomatis."
                                                        },
                                                        shape = MaterialTheme.shapes.small,
                                                        contentPadding = PaddingValues(horizontal = 10.dp, vertical = 4.dp)
                                                    ) {
                                                        Icon(
                                                            imageVector = Icons.Rounded.Add,
                                                            contentDescription = null,
                                                            modifier = Modifier.size(14.dp)
                                                        )
                                                        Spacer(Modifier.width(4.dp))
                                                        Text("Pantau Package Ini", fontSize = 11.sp)
                                                    }
                                                }
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }

                // TAB 4: WEBHOOK & PAIRING
                3 -> {
                    item {
                        M3BentoCard {
                            Text(
                                text = "Pairing Cepat (1-Klik Tanpa Ketik)",
                                style = MaterialTheme.typography.titleMedium,
                                color = cs.onSurface
                            )
                            Spacer(modifier = Modifier.height(4.dp))
                            Text(
                                text = "Salin 'Kode Pairing 1-Klik' dari Panel Admin website BloxFi, lalu tempel otomatis di sini.",
                                style = MaterialTheme.typography.bodySmall,
                                color = cs.onSurfaceVariant
                            )
                            Spacer(modifier = Modifier.height(10.dp))
                            Button(
                                onClick = { applyClipboardPairing() },
                                modifier = Modifier.fillMaxWidth(),
                                shape = MaterialTheme.shapes.small,
                                colors = ButtonDefaults.buttonColors(
                                    containerColor = statusColors.emerald,
                                    contentColor = Color.White
                                )
                            ) {
                                Icon(
                                    Icons.Rounded.ContentPaste,
                                    contentDescription = null,
                                    modifier = Modifier.size(16.dp)
                                )
                                Spacer(Modifier.width(8.dp))
                                Text("Tempel Kode Pairing dari Clipboard")
                            }
                        }
                    }

                    item {
                        M3BentoCard {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text(
                                    text = "Konfigurasi Manual Webhook",
                                    style = MaterialTheme.typography.titleMedium,
                                    color = cs.onSurface
                                )
                                IconButton(onClick = { showKeysPlain = !showKeysPlain }) {
                                    Icon(
                                        imageVector = if (showKeysPlain) {
                                            Icons.Rounded.VisibilityOff
                                        } else {
                                            Icons.Rounded.Visibility
                                        },
                                        contentDescription = "Tampilkan atau sembunyikan kunci",
                                        tint = cs.onSurfaceVariant
                                    )
                                }
                            }

                            OutlinedTextField(
                                value = webhookUrl,
                                onValueChange = { webhookUrl = it },
                                label = { Text("Webhook URL (Wajib HTTPS)") },
                                singleLine = true,
                                modifier = Modifier.fillMaxWidth()
                            )
                            Spacer(Modifier.height(8.dp))
                            OutlinedTextField(
                                value = apiKey,
                                onValueChange = { apiKey = it },
                                label = { Text("x-api-key (ANDROID_WEBHOOK_API_KEY)") },
                                singleLine = true,
                                visualTransformation = if (showKeysPlain) {
                                    VisualTransformation.None
                                } else {
                                    PasswordVisualTransformation()
                                },
                                modifier = Modifier.fillMaxWidth()
                            )
                            Spacer(Modifier.height(8.dp))
                            OutlinedTextField(
                                value = webhookSecret,
                                onValueChange = { webhookSecret = it },
                                label = { Text("Webhook Secret (ANDROID_WEBHOOK_SECRET)") },
                                singleLine = true,
                                visualTransformation = if (showKeysPlain) {
                                    VisualTransformation.None
                                } else {
                                    PasswordVisualTransformation()
                                },
                                modifier = Modifier.fillMaxWidth()
                            )
                            Spacer(Modifier.height(12.dp))
                            Button(
                                onClick = {
                                    val cleanUrl = webhookUrl.trim()
                                    if (!cleanUrl.startsWith("https://", ignoreCase = true)) {
                                        statusBanner = false to "Webhook URL wajib diawali https://."
                                        return@Button
                                    }
                                    if (apiKey.isBlank() || webhookSecret.isBlank()) {
                                        statusBanner = false to "API Key dan Webhook Secret tidak boleh kosong."
                                        return@Button
                                    }
                                    prefs.webhookUrl = cleanUrl
                                    prefs.apiKey = apiKey.trim()
                                    prefs.webhookSecret = webhookSecret.trim()
                                    prefs.monitoredPackages = selectedPackages
                                    requestListenerRebindIfPermitted(context)
                                    UploadNotificationWorker.enqueueFlush(context, forceReplace = true)
                                    statusBanner = true to "Konfigurasi webhook disimpan aman terenkripsi AES-256-GCM."
                                },
                                modifier = Modifier.fillMaxWidth(),
                                shape = MaterialTheme.shapes.small,
                                colors = ButtonDefaults.buttonColors(
                                    containerColor = cs.primary,
                                    contentColor = cs.onPrimary
                                )
                            ) {
                                Text("Simpan Konfigurasi Webhook", fontWeight = FontWeight.SemiBold)
                            }
                            Spacer(Modifier.height(8.dp))
                            OutlinedButton(
                                enabled = !testingWebhook,
                                onClick = {
                                    val cleanUrl = webhookUrl.trim()
                                    val cleanKey = apiKey.trim()
                                    val cleanSecret = webhookSecret.trim()
                                    if (!cleanUrl.startsWith("https://", ignoreCase = true)) {
                                        statusBanner = false to "Webhook URL wajib diawali https://."
                                        return@OutlinedButton
                                    }
                                    if (cleanKey.isBlank() || cleanSecret.isBlank()) {
                                        statusBanner = false to "Isi API Key dan Webhook Secret terlebih dahulu sebelum uji koneksi."
                                        return@OutlinedButton
                                    }
                                    testingWebhook = true
                                    scope.launch {
                                        val res = withContext(Dispatchers.IO) {
                                            WebhookClient.sendPing(cleanUrl, cleanKey, cleanSecret)
                                        }
                                        testingWebhook = false
                                        statusBanner = when (res) {
                                            is WebhookSendResult.Success ->
                                                true to "Koneksi website OK! API Key, HMAC Secret, dan Listener Website terbukti AKTIF."
                                            is WebhookSendResult.PermanentFailure ->
                                                false to "Tes Webhook Gagal: ${res.reason}"
                                            is WebhookSendResult.RetryableFailure ->
                                                false to "Koneksi Jaringan HP Timeout / Sibuk: ${res.reason} — Coba ketuk Tes lagi atau cek koneksi internet HP."
                                        }
                                    }
                                },
                                modifier = Modifier.fillMaxWidth(),
                                shape = MaterialTheme.shapes.small
                            ) {
                                if (testingWebhook) {
                                    CircularProgressIndicator(
                                        modifier = Modifier.size(16.dp),
                                        strokeWidth = 2.dp,
                                        color = cs.primary
                                    )
                                    Spacer(Modifier.width(8.dp))
                                    Text("Menguji Koneksi ke Website...")
                                } else {
                                    Icon(
                                        imageVector = Icons.Rounded.Refresh,
                                        contentDescription = null,
                                        modifier = Modifier.size(16.dp)
                                    )
                                    Spacer(Modifier.width(8.dp))
                                    Text("Uji Koneksi Website (Ping)")
                                }
                            }
                        }
                    }
                }
            }
        }
        }
    }
}

@Composable
private fun BloxFiHeaderCard(
    hasPermission: Boolean,
    isServiceBound: Boolean,
    isConfigured: Boolean,
    listenerEnabled: Boolean,
    themeMode: String,
    onCycleTheme: () -> Unit
) {
    val statusColors = LocalBloxFiStatusColors.current
    val ready = hasPermission && isServiceBound && isConfigured && listenerEnabled

    ElevatedCard(
        shape = MaterialTheme.shapes.large,
        colors = CardDefaults.elevatedCardColors(containerColor = Color.Transparent),
        elevation = CardDefaults.elevatedCardElevation(defaultElevation = 4.dp),
        modifier = Modifier.fillMaxWidth()
    ) {
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .background(
                    brush = Brush.linearGradient(
                        colors = if (statusColors.isDark) {
                            listOf(Color(0xFF0A2472), Color(0xFF1E3A8A), Color(0xFF312E81))
                        } else {
                            listOf(Color(0xFF003BFF), Color(0xFF1D4ED8), Color(0xFF4338CA))
                        }
                    )
                )
        ) {
            Column(modifier = Modifier.padding(18.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(12.dp),
                        modifier = Modifier.weight(1f)
                    ) {
                        Surface(
                            shape = RoundedCornerShape(14.dp),
                            color = Color.White,
                            shadowElevation = 3.dp,
                            modifier = Modifier.size(48.dp)
                        ) {
                            Image(
                                painter = painterResource(id = R.drawable.bloxfi_logo),
                                contentDescription = "Logo BloxFi",
                                contentScale = ContentScale.Fit,
                                modifier = Modifier
                                    .fillMaxSize()
                                    .padding(4.dp)
                            )
                        }
                        Column {
                            Text(
                                text = "BloxFi Admin",
                                style = MaterialTheme.typography.titleLarge,
                                color = Color.White
                            )
                            Text(
                                text = "QRIS Auto-Verifier · Hemat Baterai",
                                style = MaterialTheme.typography.bodySmall,
                                color = Color.White.copy(alpha = 0.85f)
                            )
                        }
                    }

                    IconButton(
                        onClick = onCycleTheme,
                        modifier = Modifier
                            .size(38.dp)
                            .clip(MaterialTheme.shapes.small)
                            .background(Color.White.copy(alpha = 0.18f))
                    ) {
                        Icon(
                            imageVector = if (statusColors.isDark) {
                                Icons.Rounded.LightMode
                            } else {
                                Icons.Rounded.DarkMode
                            },
                            contentDescription = "Tema ($themeMode)",
                            tint = Color.White,
                            modifier = Modifier.size(18.dp)
                        )
                    }
                }

                Spacer(Modifier.height(14.dp))

                Surface(
                    shape = RoundedCornerShape(12.dp),
                    color = if (ready) Color(0xFF065F46).copy(alpha = 0.88f) else Color(0xFF92400E).copy(alpha = 0.88f),
                    border = BorderStroke(
                        1.dp,
                        if (ready) Color(0xFF34D399).copy(alpha = 0.7f) else Color(0xFFFBBF24).copy(alpha = 0.7f)
                    ),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 9.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Box(
                            modifier = Modifier
                                .size(8.dp)
                                .clip(CircleShape)
                                .background(if (ready) Color(0xFF6EE7B7) else Color(0xFFFDE68A))
                        )
                        Text(
                            text = when {
                                ready -> "SIAP AUTO-VERIFIED · EVENT-DRIVEN (<1%/HARI)"
                                !hasPermission -> "BUTUH IZIN AKSES NOTIFIKASI ANDROID"
                                !isServiceBound -> "PERLU REBIND LAYANAN OS (KETUK DI BAWAH)"
                                !isConfigured -> "BELUM DIPASANGKAN DENGAN PANEL ADMIN"
                                else -> "LISTENER SEDANG DINONAKTIFKAN"
                            },
                            style = MaterialTheme.typography.labelSmall,
                            color = Color.White
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun M3BentoCard(content: @Composable ColumnScope.() -> Unit) {
    val sc = LocalBloxFiStatusColors.current
    ElevatedCard(
        shape = MaterialTheme.shapes.large,
        colors = CardDefaults.elevatedCardColors(containerColor = Color.Transparent),
        elevation = CardDefaults.elevatedCardElevation(defaultElevation = 2.dp),
        modifier = Modifier.fillMaxWidth()
    ) {
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .background(
                    brush = Brush.linearGradient(
                        colors = if (sc.isDark) {
                            listOf(Color(0xFF101C36), Color(0xFF0E172B))
                        } else {
                            listOf(Color(0xFFFFFFFF), Color(0xFFF3F7FF), Color(0xFFECF2FF))
                        }
                    )
                )
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(16.dp),
                content = content
            )
        }
    }
}

@Composable
private fun M3BentoMetricCard(
    modifier: Modifier = Modifier,
    label: String,
    value: String,
    caption: String,
    accent: Color
) {
    val cs = MaterialTheme.colorScheme
    val sc = LocalBloxFiStatusColors.current
    ElevatedCard(
        shape = MaterialTheme.shapes.large,
        colors = CardDefaults.elevatedCardColors(containerColor = Color.Transparent),
        elevation = CardDefaults.elevatedCardElevation(defaultElevation = 2.dp),
        modifier = modifier
    ) {
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .background(
                    brush = Brush.linearGradient(
                        colors = if (sc.isDark) {
                            listOf(accent.copy(alpha = 0.22f), Color(0xFF0F172A))
                        } else {
                            listOf(accent.copy(alpha = 0.14f), Color(0xFFFFFFFF))
                        }
                    )
                )
        ) {
            Column(modifier = Modifier.padding(14.dp)) {
                Text(
                    text = label.uppercase(),
                    style = MaterialTheme.typography.labelSmall,
                    color = accent
                )
                Spacer(Modifier.height(4.dp))
                Text(
                    text = value,
                    fontWeight = FontWeight.ExtraBold,
                    fontSize = 20.sp,
                    color = accent
                )
                Spacer(Modifier.height(2.dp))
                Text(
                    text = caption,
                    style = MaterialTheme.typography.labelMedium,
                    color = cs.onSurfaceVariant,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }
        }
    }
}

@Composable
private fun M3StatusBanner(
    ok: Boolean,
    title: String,
    message: String
) {
    val cs = MaterialTheme.colorScheme
    val sc = LocalBloxFiStatusColors.current
    val accent = if (ok) sc.emerald else cs.primary
    val bg = if (ok) sc.emeraldContainer else cs.primaryContainer
    val border = if (ok) sc.emeraldBorder else sc.dangerBorder

    Card(
        shape = MaterialTheme.shapes.small,
        colors = CardDefaults.cardColors(containerColor = bg),
        border = BorderStroke(1.dp, border),
        modifier = Modifier.fillMaxWidth()
    ) {
        Row(
            modifier = Modifier.padding(12.dp),
            verticalAlignment = Alignment.Top,
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Icon(
                imageVector = if (ok) Icons.Rounded.CheckCircle else Icons.Rounded.ErrorOutline,
                contentDescription = null,
                tint = accent,
                modifier = Modifier.size(18.dp)
            )
            Column {
                Text(title, fontWeight = FontWeight.Bold, fontSize = 12.sp, color = accent)
                Text(message, fontSize = 12.sp, color = accent)
            }
        }
    }
}

@Composable
private fun NotificationLogM3Card(
    log: NotificationQueueEntity,
    idrFormatter: NumberFormat
) {
    val cs = MaterialTheme.colorScheme
    val sc = LocalBloxFiStatusColors.current
    val (statusLabel, badgeColor, badgeBg) = when (log.status) {
        "SENT" -> Triple("AUTO-VERIFIED", sc.emerald, sc.emeraldContainer)
        "FAILED" -> Triple("GAGAL", cs.primary, cs.primaryContainer)
        else -> Triple("ANTREAN", sc.amber, sc.amberContainer)
    }

    ElevatedCard(
        shape = MaterialTheme.shapes.large,
        colors = CardDefaults.elevatedCardColors(containerColor = Color.Transparent),
        elevation = CardDefaults.elevatedCardElevation(defaultElevation = 2.dp),
        modifier = Modifier.fillMaxWidth()
    ) {
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .background(
                    brush = Brush.linearGradient(
                        colors = if (sc.isDark) {
                            listOf(badgeColor.copy(alpha = 0.16f), Color(0xFF0F172A))
                        } else {
                            listOf(badgeBg, Color(0xFFFFFFFF))
                        }
                    )
                )
        ) {
            Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = idrFormatter.format(log.amount),
                        fontFamily = FontFamily.Monospace,
                        fontWeight = FontWeight.ExtraBold,
                        fontSize = 17.sp,
                        color = cs.onSurface
                    )
                    Surface(
                        shape = RoundedCornerShape(10.dp),
                        color = badgeColor
                    ) {
                        Text(
                            text = statusLabel,
                            modifier = Modifier.padding(horizontal = 9.dp, vertical = 4.dp),
                            style = MaterialTheme.typography.labelSmall,
                            color = Color.White
                        )
                    }
                }
                Text(
                    text = log.title,
                    fontWeight = FontWeight.Bold,
                    fontSize = 13.sp,
                    color = cs.onSurface
                )
                Text(
                    text = log.message,
                    style = MaterialTheme.typography.bodySmall,
                    color = cs.onSurfaceVariant,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis
                )
                Text(
                    text = "${log.packageName} · ${log.occurredAtIso}",
                    style = MaterialTheme.typography.labelSmall,
                    color = cs.onSurfaceVariant
                )
                if (!log.serverResponse.isNullOrBlank() && log.status == "SENT") {
                    Text(
                        text = log.serverResponse,
                        fontSize = 11.sp,
                        fontWeight = FontWeight.Bold,
                        color = sc.emerald
                    )
                }
                if (!log.lastError.isNullOrBlank()) {
                    Text(
                        text = "Info: ${log.lastError}",
                        fontSize = 11.sp,
                        color = cs.primary
                    )
                }
            }
        }
    }
}

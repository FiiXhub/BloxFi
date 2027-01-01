package id.bloxfi.adminlistener.data

import androidx.room.ColumnInfo
import androidx.room.Entity
import androidx.room.Index
import androidx.room.PrimaryKey

@Entity(
    tableName = "notification_queue",
    indices = [Index(value = ["event_id"], unique = true)]
)
data class NotificationQueueEntity(
    @PrimaryKey(autoGenerate = true)
    val id: Long = 0,

    @ColumnInfo(name = "event_id")
    val eventId: String,

    @ColumnInfo(name = "package_name")
    val packageName: String,

    @ColumnInfo(name = "title")
    val title: String,

    @ColumnInfo(name = "message")
    val message: String,

    @ColumnInfo(name = "amount")
    val amount: Long,

    @ColumnInfo(name = "occurred_at_iso")
    val occurredAtIso: String,

    /** PENDING | SENT | FAILED */
    @ColumnInfo(name = "status")
    val status: String = "PENDING",

    @ColumnInfo(name = "retry_count")
    val retryCount: Int = 0,

    @ColumnInfo(name = "last_error")
    val lastError: String? = null,

    @ColumnInfo(name = "server_response")
    val serverResponse: String? = null,

    @ColumnInfo(name = "created_at_ms")
    val createdAtMs: Long = System.currentTimeMillis(),

    @ColumnInfo(name = "sent_at_ms")
    val sentAtMs: Long? = null
)

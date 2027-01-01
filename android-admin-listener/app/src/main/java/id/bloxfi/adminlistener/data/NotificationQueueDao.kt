package id.bloxfi.adminlistener.data

import androidx.room.Dao
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.Query
import kotlinx.coroutines.flow.Flow

@Dao
interface NotificationQueueDao {

    @Insert(onConflict = OnConflictStrategy.IGNORE)
    suspend fun insertIgnore(entity: NotificationQueueEntity): Long

    @Query("SELECT * FROM notification_queue WHERE status IN ('PENDING', 'FAILED') AND retry_count < 12 ORDER BY created_at_ms ASC")
    suspend fun getRetryableNotifications(): List<NotificationQueueEntity>

    @Query("UPDATE notification_queue SET status = 'SENT', last_error = NULL, server_response = :serverResponse, sent_at_ms = :sentAtMs WHERE id = :id")
    suspend fun markSent(id: Long, serverResponse: String?, sentAtMs: Long = System.currentTimeMillis())

    @Query("UPDATE notification_queue SET status = 'FAILED', retry_count = retry_count + 1, last_error = :error WHERE id = :id")
    suspend fun markFailed(id: Long, error: String)

    @Query("UPDATE notification_queue SET status = 'PENDING', retry_count = 0, last_error = NULL WHERE status = 'FAILED'")
    suspend fun resetAllFailedToPending()

    @Query("SELECT * FROM notification_queue ORDER BY created_at_ms DESC LIMIT 100")
    fun observeRecentLogs(): Flow<List<NotificationQueueEntity>>

    @Query("DELETE FROM notification_queue WHERE id = :id")
    suspend fun deleteById(id: Long)

    @Query("DELETE FROM notification_queue WHERE status = 'SENT' AND created_at_ms < :olderThanMs")
    suspend fun pruneOldSent(olderThanMs: Long)
}

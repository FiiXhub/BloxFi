package id.bloxfi.adminlistener.parser

import java.util.Locale

object PaymentAmountParser {

    private val INCOMING_KEYWORDS = listOf(
        "pembayaran",
        "diterima",
        "menerima",
        "masuk",
        "uang masuk",
        "terima",
        "berhasil",
        "qris",
        "shopeepay",
        "shopee partner",
        "gopay",
        "gobiz",
        "transfer",
        "dana",
        "saldo",
        "sukses",
        "lunas",
        "paid",
        "received",
        "credit",
        "kredit",
        "bayar",
        "nominal",
        "transaksi",
        "settlement"
    )

    private val STRONG_PAYMENT_KEYWORDS = listOf(
        "pembayaran berhasil",
        "pembayaran diterima",
        "pembayaran masuk",
        "menerima pembayaran",
        "uang masuk",
        "qris",
        "shopeepay",
        "shopee partner",
        "transaksi berhasil",
        "transfer masuk",
        "berhasil masuk",
        "dana masuk",
        "saldo masuk",
        "mutasi kredit",
        "barusan bayar",
        "received",
        "lunas"
    )

    private val OUTGOING_EXCLUSION_PHRASES = listOf(
        "transfer ke rekening lain berhasil",
        "tarik saldo gagal",
        "top up gagal",
        "pembayaran gagal",
        "transaksi gagal",
        "kadaluarsa",
        "kedaluwarsa",
        "kode otp",
        "verifikasi login",
        "kode verifikasi",
        "jangan berikan kode"
    )

    private val OTP_WORD_REGEX = Regex("""\botp\b""", RegexOption.IGNORE_CASE)

    // Matches: Rp 745, Rp745, Rp.283, Rp 29.147, Rp29.147,00, IDR 149.213, Rp 29,147
    private val CURRENCY_REGEX = Regex(
        pattern = """(?i)(?:rp\.?|idr)\s*([0-9]{1,3}(?:[.,][0-9]{3})+|[0-9]{1,9})(?:[.,]([0-9]{2}))?(?!\d)"""
    )

    fun isIncomingPaymentNotification(title: String, message: String): Boolean {
        val combined = "$title $message".lowercase(Locale("id", "ID"))
        if (OUTGOING_EXCLUSION_PHRASES.any { combined.contains(it) }) {
            return false
        }
        if (OTP_WORD_REGEX.containsMatchIn(combined)) {
            return false
        }
        return INCOMING_KEYWORDS.any { combined.contains(it) }
    }

    /**
     * Stricter check used when Smart Auto-Detect captures an un-whitelisted payment/merchant app.
     */
    fun isStrongPaymentNotification(title: String, message: String): Boolean {
        if (!isIncomingPaymentNotification(title, message)) return false
        val combined = "$title $message".lowercase(Locale("id", "ID"))
        return STRONG_PAYMENT_KEYWORDS.any { combined.contains(it) }
    }

    /**
     * Extracts integer Rupiah nominal from notification title + message.
     * Example: "Mantaap, kamu barusan bayar Rp283 ke FII STORE, Game." -> 283L
     */
    fun extractRupiahAmount(title: String, message: String): Long? {
        val text = "$title\n$message"
        val match = CURRENCY_REGEX.find(text) ?: return null
        val wholeRaw = match.groupValues[1]
        val digitsOnly = wholeRaw.replace(".", "").replace(",", "")
        val parsed = digitsOnly.toLongOrNull() ?: return null
        return if (parsed in 1L..500_000_000L) parsed else null
    }
}

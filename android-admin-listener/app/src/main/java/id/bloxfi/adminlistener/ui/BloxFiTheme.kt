package id.bloxfi.adminlistener.ui

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

@Immutable
data class BloxFiStatusColors(
    val isDark: Boolean,
    val emerald: Color,
    val emeraldContainer: Color,
    val emeraldBorder: Color,
    val amber: Color,
    val amberContainer: Color,
    val amberBorder: Color,
    val dangerBorder: Color
)

private val LightStatusColors = BloxFiStatusColors(
    isDark = false,
    emerald = Color(0xFF059669),
    emeraldContainer = Color(0xFFECFDF5),
    emeraldBorder = Color(0xFFA7F3D0),
    amber = Color(0xFFD97706),
    amberContainer = Color(0xFFFFFBEB),
    amberBorder = Color(0xFFFDE68A),
    dangerBorder = Color(0xFFFECACA)
)

private val DarkStatusColors = BloxFiStatusColors(
    isDark = true,
    emerald = Color(0xFF10B981),
    emeraldContainer = Color(0xFF0B2920),
    emeraldBorder = Color(0xFF065F46),
    amber = Color(0xFFF59E0B),
    amberContainer = Color(0xFF2B210B),
    amberBorder = Color(0xFF78350F),
    dangerBorder = Color(0xFF7F1D1D)
)

val LocalBloxFiStatusColors = staticCompositionLocalOf { LightStatusColors }

/**
 * Material 3 Light ColorScheme aligned with BloxFi Web Design System:
 * - Primary: #003BFF (BloxFi Royal Sapphire Blue)
 * - Background Canvas: #F3F6FF
 * - Surface Card: #FFFFFF
 * - Surface Well / Variant: #EEF4FF
 */
private val BloxFiM3LightScheme = lightColorScheme(
    primary = Color(0xFF003BFF),
    onPrimary = Color(0xFFFFFFFF),
    primaryContainer = Color(0xFFE8EEFF),
    onPrimaryContainer = Color(0xFF00249C),
    secondary = Color(0xFF0F172A),
    onSecondary = Color(0xFFFFFFFF),
    secondaryContainer = Color(0xFFDCE7FF),
    onSecondaryContainer = Color(0xFF1E293B),
    tertiary = Color(0xFF059669),
    onTertiary = Color(0xFFFFFFFF),
    tertiaryContainer = Color(0xFFECFDF5),
    onTertiaryContainer = Color(0xFF065F46),
    error = Color(0xFFDC2626),
    onError = Color(0xFFFFFFFF),
    errorContainer = Color(0xFFFEF2F2),
    onErrorContainer = Color(0xFF991B1B),
    background = Color(0xFFF3F6FF),
    onBackground = Color(0xFF0F172A),
    surface = Color(0xFFFFFFFF),
    onSurface = Color(0xFF0F172A),
    surfaceVariant = Color(0xFFEEF4FF),
    onSurfaceVariant = Color(0xFF475569),
    surfaceContainerLowest = Color(0xFFFFFFFF),
    surfaceContainerLow = Color(0xFFF5F8FF),
    surfaceContainer = Color(0xFFECF2FF),
    surfaceContainerHigh = Color(0xFFDCE7FF),
    outline = Color(0xFFBFD2FF),
    outlineVariant = Color(0xFFD8E4FF)
)

/**
 * Material 3 Dark ColorScheme aligned with BloxFi Deep Sapphire Dark System:
 * - Primary: #3B82F6 (Vibrant Electric Sapphire for Dark UI)
 * - Background Canvas: #070B14
 * - Surface Card: #0F172A
 * - Surface Well / Variant: #162038
 */
private val BloxFiM3DarkScheme = darkColorScheme(
    primary = Color(0xFF3B82F6),
    onPrimary = Color(0xFFFFFFFF),
    primaryContainer = Color(0xFF13244A),
    onPrimaryContainer = Color(0xFFBFDBFE),
    secondary = Color(0xFFE2E8F0),
    onSecondary = Color(0xFF070B14),
    secondaryContainer = Color(0xFF1E293B),
    onSecondaryContainer = Color(0xFFF1F5F9),
    tertiary = Color(0xFF10B981),
    onTertiary = Color(0xFF052E16),
    tertiaryContainer = Color(0xFF0B2920),
    onTertiaryContainer = Color(0xFF6EE7B7),
    error = Color(0xFFF87171),
    onError = Color(0xFF450A0A),
    errorContainer = Color(0xFF2A1215),
    onErrorContainer = Color(0xFFFCA5A5),
    background = Color(0xFF070B14),
    onBackground = Color(0xFFF1F5F9),
    surface = Color(0xFF0F172A),
    onSurface = Color(0xFFF1F5F9),
    surfaceVariant = Color(0xFF162038),
    onSurfaceVariant = Color(0xFF94A3B8),
    surfaceContainerLowest = Color(0xFF0A101F),
    surfaceContainerLow = Color(0xFF0F172A),
    surfaceContainer = Color(0xFF162038),
    surfaceContainerHigh = Color(0xFF1E2B4A),
    outline = Color(0xFF2E3F66),
    outlineVariant = Color(0xFF1E2C4A)
)

private val BloxFiM3Shapes = Shapes(
    extraSmall = RoundedCornerShape(8.dp),
    small = RoundedCornerShape(12.dp),
    medium = RoundedCornerShape(18.dp),
    large = RoundedCornerShape(22.dp),
    extraLarge = RoundedCornerShape(28.dp)
)

private val BloxFiM3Typography = Typography(
    titleLarge = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.ExtraBold,
        fontSize = 20.sp,
        letterSpacing = (-0.3).sp
    ),
    titleMedium = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Bold,
        fontSize = 15.sp
    ),
    bodyMedium = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Normal,
        fontSize = 13.sp,
        lineHeight = 19.sp
    ),
    bodySmall = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Normal,
        fontSize = 12.sp,
        lineHeight = 17.sp
    ),
    labelMedium = TextStyle(
        fontFamily = FontFamily.Monospace,
        fontWeight = FontWeight.Bold,
        fontSize = 11.sp
    ),
    labelSmall = TextStyle(
        fontFamily = FontFamily.Monospace,
        fontWeight = FontWeight.SemiBold,
        fontSize = 10.sp
    )
)

@Composable
fun BloxFiTheme(
    themeMode: String = "SYSTEM",
    content: @Composable () -> Unit
) {
    val useDark = when (themeMode) {
        "DARK" -> true
        "LIGHT" -> false
        else -> isSystemInDarkTheme()
    }
    val statusColors = if (useDark) DarkStatusColors else LightStatusColors
    val m3Scheme = if (useDark) BloxFiM3DarkScheme else BloxFiM3LightScheme

    CompositionLocalProvider(LocalBloxFiStatusColors provides statusColors) {
        MaterialTheme(
            colorScheme = m3Scheme,
            typography = BloxFiM3Typography,
            shapes = BloxFiM3Shapes,
            content = content
        )
    }
}

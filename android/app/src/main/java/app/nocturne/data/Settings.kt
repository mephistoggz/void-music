package app.nocturne.data

import android.content.Context
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow

/** Adaptive takes its colours from the cover of the song that is playing; Normal keeps the app's own. */
enum class ThemeMode { Adaptive, Normal }
enum class Appearance { System, Light, Dark }

data class Prefs(
    val theme: ThemeMode = ThemeMode.Normal,
    val appearance: Appearance = Appearance.Dark,
    /** "system", "tr" or "en". */
    val language: String = "system",
    /** Keep playing similar songs when the queue ends. */
    val autoplay: Boolean = true,
    /** "For you" on Home, built from the listening history. */
    val suggestions: Boolean = true,
    val shuffle: Boolean = false,
    val repeat: Int = 0,
    val signedIn: Boolean = false,
    val cookie: String = "",
    val askedNotifications: Boolean = false,
    /** False until the first-run questions (theme, then account) have been answered or skipped. */
    val onboarded: Boolean = false,
)

class Settings(context: Context) {
    private val store = context.getSharedPreferences("settings", Context.MODE_PRIVATE)
    private val _state = MutableStateFlow(read())
    val state: StateFlow<Prefs> get() = _state
    val value: Prefs get() = _state.value

    private fun read() = Prefs(
        theme = runCatching { ThemeMode.valueOf(store.getString("themeMode", null) ?: "") }.getOrDefault(ThemeMode.Normal),
        appearance = runCatching { Appearance.valueOf(store.getString("appearance", null) ?: "") }.getOrDefault(Appearance.Dark),
        language = store.getString("language", "system") ?: "system",
        autoplay = store.getBoolean("autoplay", true),
        suggestions = store.getBoolean("suggestions", true),
        shuffle = store.getBoolean("shuffle", false),
        repeat = store.getInt("repeat", 0),
        signedIn = store.getBoolean("signedIn", false),
        cookie = store.getString("cookie", "") ?: "",
        askedNotifications = store.getBoolean("askedNotifications", false),
        onboarded = store.getBoolean("onboarded", false),
    )

    @Synchronized
    fun update(change: (Prefs) -> Prefs) {
        val next = change(_state.value)
        if (next == _state.value) return
        _state.value = next
        store.edit()
            .putString("themeMode", next.theme.name)
            .putString("appearance", next.appearance.name)
            .putString("language", next.language)
            .putBoolean("autoplay", next.autoplay)
            .putBoolean("suggestions", next.suggestions)
            .putBoolean("shuffle", next.shuffle)
            .putInt("repeat", next.repeat)
            .putBoolean("signedIn", next.signedIn)
            .putString("cookie", next.cookie)
            .putBoolean("askedNotifications", next.askedNotifications)
            .putBoolean("onboarded", next.onboarded)
            .apply()
    }
}

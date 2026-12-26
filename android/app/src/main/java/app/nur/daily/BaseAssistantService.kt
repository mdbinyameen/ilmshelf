package app.nur.daily

import android.app.PendingIntent
import android.content.Context
import androidx.annotation.RequiresApi
import androidx.appfunctions.AppFunctionAppUnknownException
import androidx.appfunctions.AppFunctionElementNotFoundException
import androidx.appfunctions.AppFunctionInvalidArgumentException
import androidx.appfunctions.AppFunctionSerializable
import androidx.appfunctions.AppFunctionService
import androidx.appfunctions.AppFunctionServiceEntryPoint
import androidx.appfunctions.AppFunctionDeclaration
import java.time.LocalDate
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject

/** A daily ayah and hadith, each with its source. */
@AppFunctionSerializable(isDescribedByKDoc = true)
data class DailyReading(
    /** The Hijri date. */
    val hijriDate: String,
    /** The source and text of the ayah, in English. */
    val ayah: String,
    /** The source and a short summary of the hadith, in English. */
    val hadith: String,
)

/** One ayah of the Quran. */
@AppFunctionSerializable(isDescribedByKDoc = true)
data class Ayah(
    /** The surah and ayah, such as Quran 2:255. */
    val source: String,
    /** The Arabic text. */
    val arabic: String,
    /** The meaning in English, from the Rowwad Translation Center. */
    val english: String,
    /** The meaning in Urdu, by Muhammad Junagarhi. */
    val urdu: String,
)

/** What the phone's own assistant may ask for. Everything is read on the phone. */
@RequiresApi(36)
@AppFunctionServiceEntryPoint(serviceName = "AssistantService", appFunctionXmlFileName = "assistant_service")
abstract class BaseAssistantService : AppFunctionService() {
    /** Opens the live camera in IlmShelf, which finds the Quran verse it sees and shows its translation. Use it to translate or read a page of the Quran. */
    @AppFunctionDeclaration(isDescribedByKDoc = true)
    suspend fun translateQuranWithCamera(): PendingIntent = open("camera")

    /** Opens IlmShelf and starts listening to a Quran recitation, showing and speaking the translation as it is recited. */
    @AppFunctionDeclaration(isDescribedByKDoc = true)
    suspend fun translateRecitationLive(): PendingIntent = open("live")

    /** Opens the large-text view of IlmShelf for glasses and starts translating a recitation there. */
    @AppFunctionDeclaration(isDescribedByKDoc = true)
    suspend fun openGlassesView(): PendingIntent = open("glasses")

    private fun open(place: String): PendingIntent =
        PendingIntent.getActivity(this, place.hashCode(), OpenActivity.to(this, place), PendingIntent.FLAG_IMMUTABLE)

    /** Gives today's ayah, hadith and Hijri date from IlmShelf. */
    @AppFunctionDeclaration(isDescribedByKDoc = true)
    suspend fun todaysReading(): DailyReading = withContext(Dispatchers.IO) {
        val day = today()
        DailyReading(day.getString("hijri"), day.getString("ayah"), day.getString("hadith"))
    }

    /** Gives today's calculated prayer times for the location saved in IlmShelf. The local mosque comes first where they differ. */
    @AppFunctionDeclaration(isDescribedByKDoc = true)
    suspend fun todaysPrayerTimes(): String = withContext(Dispatchers.IO) {
        today().optString("times").ifEmpty {
            throw AppFunctionElementNotFoundException("Set a location in IlmShelf, under Prayers, first.")
        }
    }

    /**
     * Reads one ayah of the Quran with its English and Urdu meanings.
     *
     * @param surah The surah number, from 1 to 114.
     * @param ayah The ayah number within the surah.
     */
    @AppFunctionDeclaration(isDescribedByKDoc = true)
    suspend fun readAyah(surah: Int, ayah: Int): Ayah = withContext(Dispatchers.IO) {
        val chapters = try {
            JSONArray(assets.open("public/quran/verses.json").bufferedReader().use { it.readText() })
        } catch (_: java.io.IOException) {
            throw AppFunctionAppUnknownException("IlmShelf could not open the Quran text.")
        }
        val chapter = chapters.optJSONArray(surah - 1)
            ?: throw AppFunctionInvalidArgumentException("Surahs run from 1 to 114.")
        val verse = chapter.optJSONArray(ayah - 1)
            ?: throw AppFunctionInvalidArgumentException("Surah $surah has ayahs 1 to ${chapter.length()}.")
        fun meaning(at: Int) = verse.getString(at).replace(Regex("\\s*\\[\\d+]"), "")
        // The same marks as quran-marks.js.
        val arabic = verse.getString(0).replace('\u0657', '\u08f0').replace('\u065e', '\u08f1').replace('\u0656', '\u08f2')
        Ayah("Quran $surah:$ayah", arabic, meaning(1), meaning(2))
    }

    /** The app prepares 30 days each time it is opened. */
    private fun today(): JSONObject {
        val days = getSharedPreferences("prayer", Context.MODE_PRIVATE).getString("days", null)
        return days?.let { JSONObject(it).optJSONObject(LocalDate.now().toString()) }
            ?: throw AppFunctionElementNotFoundException("Open IlmShelf once to prepare today’s reading.")
    }
}

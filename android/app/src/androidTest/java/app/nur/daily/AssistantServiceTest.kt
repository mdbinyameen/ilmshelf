package app.nur.daily

import android.app.PendingIntent
import android.app.appfunctions.AppFunctionException
import android.app.appfunctions.AppFunctionManager
import android.app.appfunctions.ExecuteAppFunctionRequest
import android.app.appfunctions.ExecuteAppFunctionResponse
import android.app.appsearch.GenericDocument
import android.content.Intent
import android.os.CancellationSignal
import android.os.OutcomeReceiver
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.filters.SdkSuppress
import androidx.test.platform.app.InstrumentationRegistry
import java.util.concurrent.CompletableFuture
import java.util.concurrent.ExecutionException
import java.util.concurrent.TimeUnit
import org.junit.Assert.assertEquals
import org.junit.Assert.assertThrows
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith

/** Calls the assistant actions through Android, as an assistant does. Needs Android 16 or later and the built library. */
@RunWith(AndroidJUnit4::class)
@SdkSuppress(minSdkVersion = 36)
class AssistantServiceTest {
    private val context = InstrumentationRegistry.getInstrumentation().targetContext
    private val value = ExecuteAppFunctionResponse.PROPERTY_RETURN_VALUE

    private fun ask(name: String, input: Map<String, Long> = emptyMap()): ExecuteAppFunctionResponse {
        val parameters = GenericDocument.Builder<GenericDocument.Builder<*>>("", "", "")
        input.forEach { (key, number) -> parameters.setPropertyLong(key, number) }
        val request = ExecuteAppFunctionRequest.Builder(context.packageName, "app.nur.daily.BaseAssistantService#$name")
            .setParameters(parameters.build()).build()
        val answer = CompletableFuture<ExecuteAppFunctionResponse>()
        context.getSystemService(AppFunctionManager::class.java).executeAppFunction(request, context.mainExecutor, CancellationSignal(),
            object : OutcomeReceiver<ExecuteAppFunctionResponse, AppFunctionException> {
                override fun onResult(result: ExecuteAppFunctionResponse) { answer.complete(result) }
                override fun onError(error: AppFunctionException) { answer.completeExceptionally(error) }
            })
        return answer.get(15, TimeUnit.SECONDS)
    }
    private fun place(surah: Long, ayah: Long) = mapOf("surah" to surah, "ayah" to ayah)

    @Test fun readsAnAyah() {
        val verse = ask("readAyah", place(4, 164)).resultDocument.getPropertyDocument(value)!!
        assertEquals("Quran 4:164", verse.getPropertyString("source"))
        assertTrue(verse.getPropertyString("english")!!.endsWith("spoke to Moses directly."))
        for (wrong in listOf(place(115, 1), place(1, 8), place(0, 0)))
            assertThrows(ExecutionException::class.java) { ask("readAyah", wrong) }
    }

    @Test fun givesTodaysReadingOnceTheAppWasOpened() {
        context.startActivity(Intent(context, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        val reading = generateSequence { runCatching { ask("todaysReading") }.getOrNull() ?: Thread.sleep(1000) }
            .take(20).filterIsInstance<ExecuteAppFunctionResponse>().first().resultDocument.getPropertyDocument(value)!!
        assertTrue(Regex("""\d+:\d+""").containsMatchIn(reading.getPropertyString("ayah")!!))
        assertTrue(reading.getPropertyString("hijriDate")!!.endsWith("AH"))
    }

    @Test fun opensTheCamera() {
        for (name in listOf("translateRecitationLive", "openGlassesView", "translateQuranWithCamera")) {
            val open = ask(name).extras.getParcelable("property/$value", PendingIntent::class.java)!!
            assertTrue(open.isActivity && open.isImmutable && open.creatorPackage == context.packageName)
            if (name == "translateQuranWithCamera") open.send()
        }
        Thread.sleep(9000)
    }
}

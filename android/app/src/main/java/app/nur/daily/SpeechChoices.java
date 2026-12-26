package app.nur.daily;

import java.util.ArrayList;
import java.util.List;

/** Ways to ask for Arabic speech recognition, best first. Phones differ in the service and country that have it. */
final class SpeechChoices {
    static final class Choice {
        /** Package and class of the service, or null for the phone's default. */
        final String[] service;
        final String language;
        final boolean offline;
        Choice(String[] service, String language, boolean offline) {
            this.service = service;
            this.language = language;
            this.offline = offline;
        }
    }
    private static final String GOOGLE = "com.google.android.googlequicksearchbox";
    private SpeechChoices() {}

    static List<Choice> of(List<String[]> services) {
        List<Choice> choices = new ArrayList<>();
        // The phone decides first. Asking only for offline Arabic hears nothing where it is not downloaded.
        choices.add(new Choice(null, "ar-SA", false));
        choices.add(new Choice(null, "ar-SA", true));
        List<String[]> sorted = new ArrayList<>(services);
        sorted.sort((a, b) -> Boolean.compare(b[0].equals(GOOGLE), a[0].equals(GOOGLE)));
        for (String[] service : sorted) choices.add(new Choice(service, "ar-SA", false));
        choices.add(new Choice(null, "ar-EG", false));
        choices.add(new Choice(null, "ar", false));
        return choices;
    }
}

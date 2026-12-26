package app.nur.watch;

import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.database.sqlite.SQLiteDatabase;
import android.database.sqlite.SQLiteOpenHelper;
import org.json.JSONArray;
import org.json.JSONObject;

final class PrayerHistoryStore extends SQLiteOpenHelper {
    private static final String MIGRATED = "watchHistoryMigrated";

    PrayerHistoryStore(Context context) {
        super(context, "prayer-history.db", null, 1);
    }

    @Override public void onCreate(SQLiteDatabase db) {
        db.execSQL("CREATE TABLE sessions (_id INTEGER PRIMARY KEY, report_id TEXT UNIQUE NOT NULL,"
                + " started_at INTEGER NOT NULL, payload TEXT NOT NULL)");
        db.execSQL("CREATE INDEX sessions_by_time ON sessions(started_at DESC, _id DESC)");
    }

    @Override public void onUpgrade(SQLiteDatabase db, int oldVersion, int newVersion) {
        throw new IllegalStateException("Unsupported prayer history schema upgrade");
    }

    void importRecent(Context context, boolean force) {
        android.content.SharedPreferences prefs = Plan.store(context);
        if (!force && prefs.getBoolean(MIGRATED, false)) return;
        SQLiteDatabase db = getWritableDatabase();
        db.beginTransaction();
        try {
            JSONArray reports = Reports.recent(prefs);
            for (int i = reports.length() - 1; i >= 0; i--) {
                JSONObject report = reports.optJSONObject(i);
                if (report != null) insert(db, report);
            }
            db.setTransactionSuccessful();
        } finally {
            db.endTransaction();
        }
        prefs.edit().putBoolean(MIGRATED, true).apply();
    }

    void save(JSONObject report) {
        insert(getWritableDatabase(), report);
    }

    private void insert(SQLiteDatabase db, JSONObject report) {
        String id = report.optString("id");
        long started = report.optLong("start");
        if (id.isEmpty() || started <= 0) return;
        ContentValues row = new ContentValues();
        row.put("report_id", id);
        row.put("started_at", started);
        row.put("payload", report.toString());
        db.insertWithOnConflict("sessions", null, row, SQLiteDatabase.CONFLICT_IGNORE);
    }

    Cursor sessions() {
        return getReadableDatabase().query("sessions", new String[]{"_id", "payload"}, null,
                null, null, null, "started_at DESC, _id DESC");
    }

    /** The newest session, or -1 when there is none. */
    long newest() {
        try (Cursor session = sessions()) {
            return session.moveToFirst() ? session.getLong(0) : -1;
        }
    }

    String payload(long rowId) {
        try (Cursor session = getReadableDatabase().query("sessions", new String[]{"payload"},
                "_id = ?", new String[]{Long.toString(rowId)}, null, null, null)) {
            return session.moveToFirst() ? session.getString(0) : null;
        }
    }
}

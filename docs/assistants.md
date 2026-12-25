# Command line and AI assistants

IlmShelf can be used from a terminal, by an AI assistant on a computer, or by the assistant on your phone.

## On a computer

The command line and the MCP server read the offline library on your computer and quote it with its source. They cannot change anything or read your profiles, bookmarks or prayer log.

You need Node 22.12 or later and a [built library](development.md#build-the-library). Prayer times work without the library.

### Command line

```sh
node agent/cli.mjs search how many prophets
node agent/cli.mjs quran 2:255-257
node agent/cli.mjs hadith bukhari 1
node agent/cli.mjs tafsir 2:255 --part 2
node agent/cli.mjs prayer-times 51.5 -0.12 --timezone Europe/London
```

Add `--json` for data, or `--help` after a command for its options. Run `npm link` once to type `ilmshelf` instead of `node agent/cli.mjs`.

If the library is in another folder, set `ILMSHELF_LIBRARY` to it. That folder must contain `quran`, `research` and `hybrid`.

### AI assistants (MCP)

The server works with assistants that can start a local [MCP](https://modelcontextprotocol.io) server. Add this to the assistant's MCP settings, with the full path to your copy:

```json
{
  "mcpServers": {
    "ilmshelf": {
      "command": "node",
      "args": ["/full/path/to/ilmshelf/agent/cli.mjs", "mcp"]
    }
  }
}
```

In Claude Code, use one of these instead:

```sh
claude mcp add ilmshelf -- node /full/path/to/ilmshelf/agent/cli.mjs mcp
claude --plugin-dir /full/path/to/ilmshelf
```

The second loads this repository as a plugin for one session.

| Tool | Gives |
| --- | --- |
| `search` | Short quotations that answer a question, or a clear statement that none do |
| `quran` | Ayahs in Arabic, English and Urdu |
| `hadith` | One hadith with its gradings |
| `tafsir` | Ibn Kathir's commentary on an ayah |
| `prayer_times` | Prayer times and Qibla for a location |

## On a phone

The app offers these actions to the phone's own assistant. The phone must have the app installed; no computer is needed.

| Action | Android | iPhone |
| --- | --- | --- |
| Open the live camera to translate the Quran | Yes | Yes |
| Start live translation of a recitation | Yes | No |
| Open the glasses view | Yes, and starts listening | Yes, without listening |
| Today's ayah and hadith | Yes | Yes |
| Today's prayer times | Yes | Yes |
| Read one ayah | Yes | Yes |

**iPhone:** needs iOS 16. Say "Translate the Quran with IlmShelf" or "Open IlmShelf on my glasses" to Siri, or find the actions in the Shortcuts app.

**Android:** needs Android 16. The actions use [AppFunctions](https://developer.android.com/ai/appfunctions). Android lets only approved assistants call them, and Gemini does so only for apps that Google has accepted into its developer preview. Until then, press and hold the IlmShelf icon to open the camera, live translation or the glasses view. That works on every supported Android version.

Prayer times need a location set in the app. An assistant receives the times, never the location. Other apps and websites cannot use these actions to open the camera or microphone.

## Know the limits

- IlmShelf works offline, but an assistant sends your question, any location you give and the quoted text to its own provider.
- An assistant can still misquote or draw its own conclusions. Check the source it names. Ask a scholar about personal rulings.
- Assistants that accept only a web address cannot use it. Hosting the library for others would publish its texts, and permission is not confirmed for all of them. See [content sources](content-sources.md).

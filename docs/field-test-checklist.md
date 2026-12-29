# Ember Node field test

## Conversations without AI

Use a temporary data root for a trial run. From the repository root in a
fresh PowerShell window with dependencies installed, run the following.

```powershell
$env:EMBER_NODE_DATA_ROOT = Join-Path $env:TEMP ("ember-field-" + [guid]::NewGuid())
$env:EMBER_NODE_HOST = '127.0.0.1'
$env:EMBER_NODE_PORT = '3478'
$env:OLLAMA_BASE_URL = 'http://127.0.0.1:1'
node app/server.js
```

Open `http://127.0.0.1:3478` in a private browser window. Keep the window
open through the restart. Use sample writing only. These settings apply
to this PowerShell session, and the sample data stays in the temporary folder.

1. Open **Settings**. Confirm the runtime is unavailable, then close Settings.
2. Write a short observation with a line break. Choose **Save note**.
   Expect one saved message, no generated reply and an empty editor.
3. Name the chat **Bench notes** using **Chat tools → Rename**. Start a
   second chat, then return to Bench notes. Check that the text is intact.
4. Stop the server with Ctrl+C. Run `node app/server.js` again in the same
   shell. Reload the page, select Bench notes and export it with
   **Chat tools → Export Markdown**. Check the title, text and line breaks.
5. Reload and start typing immediately. If a saved chat is still loading,
   it must leave your new draft in place. Save it and check the destination.
6. Review **Chat tools → Active instructions**. Fresh defaults should show
   Observe → Reflect → Act → Refine → Relate. Reviewing them should leave
   the files unchanged.

## Moving to another laptop

Save any browser drafts before the move. With Ember Node stopped, copy the
whole data root separately from the software. The Windows default is
`Documents\Ember-Node-Data` under your home folder. Check the server's
startup log for overrides. A Git bundle carries source history only.
Verify a saved chat and its Markdown export on the new machine before
retiring the original copy.

## Optional AI check on a stable machine

Use a separate test session with a working local model. Save a sample note
containing a unique word. Ask the local AI about it in the same chat.
Confirm that one reply is saved and survives a reload. Record the selected
model and any runtime errors. This check requires live inference.

## Historical Signal Threads and Saga Smith checklist

These steps apply to the earlier interface. The current browser opens Conversations.

### Manual Cycle Test

1. Create a Signal Thread.
2. Write a Current Situation.
3. Write an Open Pressure.
4. Complete one Saga Cycle (Application → Observation → Reflection).
5. Confirm the Observation was recorded.
6. Confirm the Reflection was recorded.
7. Update Compression (what is worth carrying forward?).
8. Copy Brief.
9. Export Markdown.
10. Reopen the thread and confirm it still makes sense.

### Testing Prompts

- What felt natural?
- What felt awkward?
- What did I skip?
- What did I want to write but could not?
- Could I recreate this on paper?
- Could I hand this to another AI?


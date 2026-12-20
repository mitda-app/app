// Android: the widgets' cards (feed.ts) go to the local module (target.android.ts). The server's silent `crew` push
// reaches the app's one push task (src/live/heimweg.android.ts), which rewrites the Crew widget with the app closed;
// a claim still ends 30 minutes after it was last heard.
export * from './feed';

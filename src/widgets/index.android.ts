// Android: the widgets' cards (feed.ts) go to the local module (target.android.ts). The server's silent `crew` push is
// sent to iPhones only, so here the Crew widget is as fresh as the last time the app was open, and says so by ending
// its claim after 30 minutes.
export * from './feed';

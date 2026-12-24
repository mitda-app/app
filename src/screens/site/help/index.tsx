// The help centre (docs/tech/SITE.md "Help"): /help, a topic (/help/deals) and an article (/help/redeem-a-deal). The same
// pages on the web and in the app. The texts are in articles.ts; there are no tickets, whoever finds nothing writes a mail.
import { Stack, type Href } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { Swap } from '@/components/motion';
import { OnSoft, ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { brandBody, brandBodyBold, brandSurface, categoryColors, colors, control, onSoft, radius, site, siteShell, space, type CategoryFamily, type icons } from '@/constants/theme';
import { i18n, t } from '@/i18n';
import { launched } from '@/utils/app-links';

import { Lost } from '../lost';
import { m } from '../motion';
import { Band, CONTACT, onInk, P, Pitch, SiteLink, SiteNav, SitePage } from '../shell';
import { Pill, pillWidth } from '../venue-search';
import { articleOf, HELP_TOP, HELP_TOPICS, helpPath, inTopic, isTopic, type HelpArticle, type HelpTopic } from './articles';
import { searchHelp } from './search';

const web = process.env.EXPO_OS === 'web';
// Buttons into the app: once it is out, and always in the app itself (as on the start page).
const open = launched || !web;
const k = (key: string, v?: object) => t(`site.help.${key}`, v);
const language = () => (i18n.locale === 'en' ? 'en' : 'de');

const LOOK: Record<HelpTopic, { icon: keyof typeof icons; family: CategoryFamily }> = {
  start: { icon: 'plans', family: 'violet' },
  plan: { icon: 'vote', family: 'yellow' },
  deals: { icon: 'deal', family: 'orange' },
  out: { icon: 'transit', family: 'green' },
  account: { icon: 'account', family: 'blue' },
  partners: { icon: 'store', family: 'pink' },
};
const SITE_LABEL: Record<NonNullable<HelpArticle['site']>, string> = {
  '/get': 'get',
  '/for-places/start': 'placeStart',
  '/for-organizers': 'organizers',
  '/legal/partners': 'terms',
  '/legal/privacy': 'privacy',
  '/for-places': 'places',
};

/** A text of articles.ts: what stands between two `*` is a button or a place to tap, and is bold. */
function Marked({ text }: { text: string }) {
  return (
    <ThemedText style={[brandBody, { flex: 1 }]}>
      {text.split('*').map((part, i) =>
        i % 2 ? (
          <ThemedText key={i} style={brandBodyBold}>
            {part}
          </ThemedText>
        ) : (
          part
        ),
      )}
    </ThemedText>
  );
}

/** Questions as rows, each a link to its article. `topics`: under each question what it belongs to (search, "Oft gefragt"). */
function Questions({ articles, topics }: { articles: readonly HelpArticle[]; topics?: boolean }) {
  return (
    <View role="list" style={{ borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.separator }}>
      {articles.map((a) => (
        <View key={a.slug} role="listitem" style={{ borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.separator }}>
          <Touchable {...m('link')} accessibilityRole="link" href={helpPath(a.slug) as Href} style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg, minHeight: control.lg, paddingVertical: space.lg }}>
            <View style={{ flex: 1, gap: space.xxs }}>
              <ThemedText variant="headline" style={[brandBodyBold, siteShell.faq.q]}>
                {a[language()].title}
              </ThemedText>
              {topics ? (
                <ThemedText variant="subhead" tone="secondaryLabel" style={brandBody}>
                  {k(`topics.${a.topic}.title`)}
                </ThemedText>
              ) : null}
            </View>
            <View {...m('chev')}>
              <Icon name="chevron" size="inline" color={colors.secondaryLabel} />
            </View>
          </Touchable>
        </View>
      ))}
    </View>
  );
}

/** The way out when nothing helped: one address, no form. `subject`: the question they stood on, so we know what is meant. */
function Contact({ subject }: { subject?: string }) {
  const mail = `mailto:${CONTACT}${subject ? `?subject=${encodeURIComponent(k('contact.subject', { title: subject }))}` : ''}`;
  return (
    <Band tone="ink" ink>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: space.xl }}>
        <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: site.wide, gap: space.md }}>
          <Pitch>{k('contact.title')}</Pitch>
          <P color={onInk.muted}>{k('contact.body')}</P>
        </View>
        <Button accessibilityRole="link" icon="mail" label={CONTACT} href={mail as Href} style={{ minHeight: control.lg, backgroundColor: brandSurface.onInk }} color={brandSurface.ink} />
      </View>
    </Band>
  );
}

/**
 * Every help page: the poster with the search, then the page. What is typed replaces the page below with what was
 * found, as it is typed; an emptied field brings the page back. `head`: what stands over the field.
 */
function Help({ head, subject, children }: { head?: ReactNode; subject?: string; children: ReactNode }) {
  const [query, setQuery] = useState('');
  const asked = query.trim().length > 1;
  const found = asked ? searchHelp(query, language()) : [];
  return (
    <SitePage foot={{ tone: 'ink' }}>
      <Band tone="poster" size={head ? 'normal' : 'tight'} style={{ paddingTop: space.lg, gap: head ? space.xxl : space.xl }}>
        <SiteNav />
        {head}
        <View {...(head ? m('in', 2) : null)} {...({ role: 'search' } as object)} style={{ width: '100%', maxWidth: pillWidth }}>
          <Pill
            tone="poster"
            icon="search"
            label={k('search')}
            placeholder={k('search')}
            value={query}
            onChangeText={setQuery}
            autoCorrect={false}
            autoCapitalize="none"
            enterKeyHint="search"
            clearButtonMode="while-editing"
          />
        </View>
      </Band>
      <Swap id={asked ? 'found' : 'page'}>
        {asked ? (
          <Band>
            <View aria-live="polite" style={{ gap: space.sm }}>
              <Pitch enter={0} style={siteShell.type.answer}>
                {found.length ? k(found.length === 1 ? 'found.one' : 'found.other', { count: found.length }) : k('found.none')}
              </Pitch>
              {found.length ? null : <P enter={0}>{k('found.noneBody')}</P>}
            </View>
            {found.length ? <Questions articles={found} topics /> : null}
          </Band>
        ) : (
          children
        )}
      </Swap>
      <Contact subject={asked ? query.trim() : subject} />
    </SitePage>
  );
}

/** /help: the search, the six topics, and what is asked most. */
export function HelpHome() {
  return (
    <Help
      head={
        <View style={{ gap: space.md }}>
          <Pitch level={1} enter={0} style={siteShell.type.statement}>
            {k('title')}
          </Pitch>
          <P lead enter={1}>
            {k('lead')}
          </P>
        </View>
      }>
      <Band>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.lg }}>
          {HELP_TOPICS.map((topic, i) => (
            <View key={topic} {...m('in', 2 + (i % 3))} style={{ flexGrow: 1, flexShrink: 1, flexBasis: site.column }}>
              <Touchable
                {...m('lift')}
                accessibilityRole="link"
                href={helpPath(topic) as Href}
                style={{ flex: 1, flexDirection: 'row', alignItems: 'center', padding: space.xl, gap: space.lg, borderRadius: radius.xxl, borderCurve: 'continuous', backgroundColor: categoryColors[LOOK[topic].family].soft }}>
                <Icon name={LOOK[topic].icon} size="art" color={onSoft.label} />
                <OnSoft.Provider value>
                  <View style={{ flex: 1, gap: space.xxs }}>
                    <ThemedText variant="displaySmall" accessibilityRole="header" aria-level={2}>
                      {k(`topics.${topic}.title`)}
                    </ThemedText>
                    <ThemedText tone="secondaryLabel" style={brandBody}>
                      {k(`topics.${topic}.hint`)}
                    </ThemedText>
                  </View>
                </OnSoft.Provider>
              </Touchable>
            </View>
          ))}
        </View>
      </Band>
      <Band style={{ paddingTop: 0 }}>
        <Pitch>{k('top')}</Pitch>
        <Questions articles={HELP_TOP.map((slug) => articleOf(slug)!)} topics />
      </Band>
    </Help>
  );
}

/** Where this page is: back to all help, and to its topic. */
function Crumbs({ topic }: { topic?: HelpTopic }) {
  return (
    <View role="navigation" aria-label={k('crumbs')} style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.sm }}>
      <SiteLink href="/help" label={k('nav')} />
      {topic ? (
        <>
          <Icon name="chevron" size="inline" color={colors.secondaryLabel} />
          <SiteLink href={helpPath(topic)} label={k(`topics.${topic}.title`)} />
        </>
      ) : null}
    </View>
  );
}

function Topic({ topic }: { topic: HelpTopic }) {
  return (
    <Help>
      <Stack.Screen options={{ title: k(`topics.${topic}.title`) }} />
      <Band>
        <View style={{ gap: space.lg }}>
          <Crumbs />
          <Pitch level={1} enter={0}>
            {k(`topics.${topic}.title`)}
          </Pitch>
          <P lead enter={1}>
            {k(`topics.${topic}.hint`)}
          </P>
        </View>
        <Questions articles={inTopic(topic)} />
      </Band>
    </Help>
  );
}

/** An article: the answer first, then the steps, then what else can matter. Beside it (under it on a phone) the topic's other questions. */
function Article({ article }: { article: HelpArticle }) {
  const { topic, app, site: page } = article;
  const text = article[language()];
  const ground = categoryColors[LOOK[topic].family].soft;
  const others = inTopic(topic).filter((a) => a !== article);
  return (
    <Help subject={text.title}>
      <Stack.Screen options={{ title: text.title }} />
      <Band>
        <Crumbs topic={topic} />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: space.xxxl * 2, rowGap: space.xxxl }}>
          <View role="article" style={{ flexGrow: 3, flexShrink: 1, flexBasis: site.wide, maxWidth: siteShell.pitch, gap: space.xxl }}>
            <View style={{ gap: space.lg }}>
              <Pitch level={1} enter={0} style={siteShell.type.answer}>
                {text.title}
              </Pitch>
              <P lead enter={1}>
                {text.short}
              </P>
            </View>
            {text.steps ? (
              <View {...m('in', 2)} role="list" style={{ gap: space.lg }}>
                {text.steps.map((step, i) => (
                  <View key={step} role="listitem" style={{ flexDirection: 'row', gap: space.lg }}>
                    <View style={{ width: control.md, height: control.md, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center', backgroundColor: ground }}>
                      <OnSoft.Provider value>
                        <ThemedText variant="headline" style={brandBodyBold}>
                          {i + 1}
                        </ThemedText>
                      </OnSoft.Provider>
                    </View>
                    {/* The first line stands beside the number's middle, longer ones run on under it. */}
                    <View style={{ flex: 1, minHeight: control.md, justifyContent: 'center' }}>
                      <View style={{ flexDirection: 'row' }}>
                        <Marked text={step} />
                      </View>
                    </View>
                  </View>
                ))}
              </View>
            ) : null}
            {text.notes ? (
              <View {...m('in', 3)} style={{ padding: space.xl, gap: space.md, borderRadius: radius.xxl, borderCurve: 'continuous', backgroundColor: colors.surface }}>
                <ThemedText variant="headline" accessibilityRole="header" aria-level={2} style={brandBodyBold}>
                  {k('notes')}
                </ThemedText>
                <View role="list" style={{ gap: space.md }}>
                  {text.notes.map((note) => (
                    <View key={note} role="listitem" style={{ flexDirection: 'row', gap: space.md }}>
                      <ThemedText aria-hidden accessibilityElementsHidden importantForAccessibility="no" style={brandBody}>
                        •
                      </ThemedText>
                      <Marked text={note} />
                    </View>
                  ))}
                </View>
              </View>
            ) : null}
            {(app && open) || page ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.xl, rowGap: space.sm }}>
                {app && open ? <Button accessibilityRole="link" label={k('go')} href={app as Href} style={{ minHeight: control.lg }} /> : null}
                {page ? <SiteLink href={page} label={k(`site.${SITE_LABEL[page]}`)} chevron /> : null}
              </View>
            ) : null}
          </View>
          <View role="complementary" style={{ flexGrow: 1, flexShrink: 1, flexBasis: site.column, gap: space.md }}>
            <ThemedText variant="headline" accessibilityRole="header" aria-level={2} style={brandBodyBold}>
              {k('more', { topic: k(`topics.${topic}.title`) })}
            </ThemedText>
            <View role="list" style={{ gap: space.xs }}>
              {others.map((a) => (
                <View key={a.slug} role="listitem">
                  <Touchable accessibilityRole="link" href={helpPath(a.slug) as Href} style={{ minHeight: control.md, justifyContent: 'center', paddingVertical: space.xs }}>
                    <ThemedText tone="secondaryLabel" style={brandBody}>
                      {a[language()].title}
                    </ThemedText>
                  </Touchable>
                </View>
              ))}
            </View>
          </View>
        </View>
      </Band>
    </Help>
  );
}

/** /help/<slug>: a topic or an article; anything else is the 404. */
export function HelpPage({ slug }: { slug: string }) {
  const article = articleOf(slug);
  // Keyed: from one article to the next the search field starts empty.
  return isTopic(slug) ? <Topic key={slug} topic={slug} /> : article ? <Article key={slug} article={article} /> : <Lost kind="missing" />;
}

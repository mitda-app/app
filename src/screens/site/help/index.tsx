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
import { brandBody, brandBodyBold, brandSurface, categoryColors, colors, control, onSoft, radius, site, siteHelp, siteShell, space, type CategoryFamily, type icons } from '@/constants/theme';
import { appLang, t } from '@/i18n';

import { Lost } from '../lost';
import { m } from '../motion';
import { Band, CONTACT, onInk, P, Pitch, SiteLink, SitePage } from '../shell';
import { Pill, pillWidth } from '../venue-search';
import { articleOf, HELP_TOP, HELP_TOPICS, helpPath, inTopic, isTopic } from './articles';
import { Block, HelpCss, open, Title } from './blocks';
import { HELP_GROUND } from './ground';
import { HelpHero } from './hero';
import { searchHelp } from './search';
import type { HelpArticle, HelpTopic } from './types';

const web = process.env.EXPO_OS === 'web';
const k = (key: string, v?: object) => t(`site.help.${key}`, v);

const LOOK: Record<HelpTopic, { icon: keyof typeof icons; family: CategoryFamily }> = {
  start: { icon: 'plans', family: 'violet' },
  plan: { icon: 'vote', family: 'yellow' },
  deals: { icon: 'deal', family: 'orange' },
  out: { icon: 'transit', family: 'green' },
  account: { icon: 'account', family: 'blue' },
  partners: { icon: 'store', family: 'pink' },
};
const READ_LABEL: Record<NonNullable<HelpArticle['read']>, string> = {
  '/for-organizers': 'organizers',
  '/legal/partners': 'terms',
  '/legal/privacy': 'privacy',
  '/for-places': 'places',
};

/** Questions as rows, each a link to its article. `topics`: under each question what it belongs to (search, "Oft gefragt"). */
function Questions({ articles, topics }: { articles: readonly HelpArticle[]; topics?: boolean }) {
  return (
    <View role="list" style={{ borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.separator }}>
      {articles.map((a) => (
        <View key={a.slug} role="listitem" style={{ borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.separator }}>
          <Touchable {...m('link')} accessibilityRole="link" href={helpPath(a.slug) as Href} style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg, minHeight: control.lg, paddingVertical: space.lg }}>
            <View style={{ flex: 1, gap: space.xxs }}>
              <ThemedText variant="headline" style={[brandBodyBold, siteShell.faq.q]}>
                {a[appLang()].title}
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
 * Every help page: the search, then the page. What is typed replaces the page below with what was
 * found, as it is typed; an emptied field brings the page back. `home`: under the big question (hero.web.tsx), else in a slim band.
 */
function Help({ home, subject, children }: { home?: boolean; subject?: string; children: ReactNode }) {
  const [query, setQuery] = useState('');
  const asked = query.trim().length > 1;
  const found = asked ? searchHelp(query, appLang()) : [];
  const field = (
    <View {...({ role: 'search' } as object)} style={{ width: '100%', maxWidth: pillWidth }}>
      <Pill
        tone={web ? 'paper' : 'poster'}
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
  );
  return (
    <SitePage foot={{ tone: 'ink' }}>
      {home ? (
        <HelpHero title={k('title')} lead={k('lead')} asked={asked}>
          {field}
        </HelpHero>
      ) : (
        <Band nav tone={web ? 'paper' : 'poster'} ground={web ? HELP_GROUND : undefined} size="tight" style={{ paddingTop: space.lg, alignItems: 'center' }}>
          {field}
        </Band>
      )}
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
    <Help home>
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

/** The one action at the end. Before the app is out the site has nowhere to send a guest: there it offers the one mail. */
function Action({ article: { topic, to, early, read, ...article } }: { article: HelpArticle }) {
  const soon = !early && !open;
  const { title, line, label } = soon ? { title: k('soon.title'), line: k('soon.line'), label: k('soon.label') } : (article[appLang()].cta ?? {});
  if (!to && !read) return null;
  return (
    <View style={{ gap: space.md }}>
      {to ? (
        <OnSoft.Provider value>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.xxl, rowGap: space.xl, padding: space.xxl, borderRadius: radius.xxl, borderCurve: 'continuous', backgroundColor: categoryColors[LOOK[topic].family].soft }}>
            <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: site.column, gap: space.sm }}>
              <Title>{title!}</Title>
              <ThemedText style={brandBody}>{line}</ThemedText>
            </View>
            <Button accessibilityRole="link" label={label!} href={(soon ? '/get' : to) as Href} style={{ minHeight: control.lg }} />
          </View>
        </OnSoft.Provider>
      ) : null}
      {read ? <SiteLink href={read} label={k(`site.${READ_LABEL[read]}`)} chevron /> : null}
    </View>
  );
}

/** An article: the answer first, what it takes, then its blocks (blocks.tsx), one action, and what to read next. */
function Article({ article }: { article: HelpArticle }) {
  const { topic, next } = article;
  const { family } = LOOK[topic];
  const text = article[appLang()];
  return (
    <Help subject={text.title}>
      <Stack.Screen options={{ title: text.title }} />
      <HelpCss />
      <Band>
        <View role="article" style={{ width: '100%', maxWidth: siteHelp.width, alignSelf: 'center', gap: siteHelp.gap }}>
          <View style={{ gap: space.lg }}>
            <Crumbs topic={topic} />
            <Pitch level={1} enter={0}>
              {text.title}
            </Pitch>
            <P lead enter={1}>
              {text.short}
            </P>
            {text.needs ? (
              <View {...m('in', 2)} role="list" style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: space.xl, rowGap: space.sm }}>
                {text.needs.map(([icon, need]) => (
                  <View key={need} role="listitem" style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
                    <Icon name={icon} size="body" color={colors.secondaryLabel} />
                    <ThemedText style={brandBodyBold}>{need}</ThemedText>
                  </View>
                ))}
              </View>
            ) : null}
          </View>
          {text.body.map((block, i) => (
            <View key={i} {...(i ? m('reveal') : m('in', 3))}>
              <Block block={block} family={family} />
            </View>
          ))}
          <Action article={article} />
          <View style={{ gap: space.lg }}>
            <Title>{k('next')}</Title>
            <Questions articles={next.map((slug) => articleOf(slug)!)} />
            <SiteLink href={helpPath(topic)} label={k('more', { topic: k(`topics.${topic}.title`) })} chevron />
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

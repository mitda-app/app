// "Wie war's?" (docs/tech/VISITS.md): the question at the top of the Pläne tab, the morning after a night out.
import { useConvexAuth, useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { StyleSheet, View, type ViewStyle } from "react-native";
import Animated, {
  LayoutAnimationConfig,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";

import { api } from "@convex/_generated/api";
import { HOUR } from "@convex/lib/time";
import { byEvidence, type Rating } from "@convex/lib/visits";
import { LiveBlob, type BlobAct } from "@/components/blob";
import { Button } from "@/components/button";
import { cardSurface, SectionHeader } from "@/components/card";
import { RoundChoice } from "@/components/icon-button";
import { Media } from "@/components/media";
import {
  fadeIn,
  fadeOut,
  Fold,
  leaveUp,
  Resize,
  slide,
  Swap,
} from "@/components/motion";
import { pageContent } from "@/components/page";
import { ThemedText } from "@/components/themed-text";
import { useToast } from "@/components/toast";
import { blob, cardStack, colors, space, spring, visitCard } from "@/constants/theme";
import { useKept } from "@/hooks/use-kept";
import { useGate } from "@/hooks/use-nudge";
import { useRun } from "@/hooks/use-run";
import { t } from "@/i18n";
import { queryClock } from "@/utils/clock";
import { formatDay } from "@/utils/format";
import { guestToken, rememberedPlans, store } from "@/utils/guest";
import { askReview, noteReview } from "@/utils/store-review";

import { MatesAgain } from "./mates";

const thisHour = () => queryClock(Date.now(), HOUR);
// On the `Resize` around the top card: its edge glides to the next height and cuts the content there.
const clip = {
  borderRadius: cardSurface.borderRadius,
  borderCurve: cardSurface.borderCurve,
  overflow: "hidden",
} as const;

const web = process.env.EXPO_OS === "web";
const lean = (depth: number) =>
  depth ? parseFloat(cardStack.tilt[depth - 1]) : 0;

/**
 * One card of the stack as a bare surface, nothing to read or press: straight under the top card's content at depth 0,
 * leaning out behind it at 1 and 2. Keyed by its visit, so when the card above is answered it turns from its lean
 * into the next place up on `spring.default` (and takes the card's own colour once it is the top one), while its
 * frame follows the top card's height. Reduce Motion: the lean and the size are simply there; it still fades.
 */
function Surface({ depth }: { depth: number }) {
  const turn = useSharedValue(lean(depth));
  const top = useSharedValue(depth ? 0 : 1);
  useEffect(() => {
    turn.set(withSpring(lean(depth), spring.default));
    top.set(withSpring(depth ? 0 : 1, spring.effects));
  }, [depth, turn, top]);
  const tilt = useAnimatedStyle(() => ({
    transform: [{ rotate: `${turn.get()}deg` }],
  }));
  const lit = useAnimatedStyle(() => ({ opacity: top.get() }));
  return (
    <Animated.View
      entering={fadeIn}
      exiting={fadeOut}
      // Web: no `slide`; the box follows the top card's animated height by itself (`Resize`).
      layout={slide}
      pointerEvents="none"
      aria-hidden
      style={StyleSheet.absoluteFill}
    >
      <Animated.View
        style={[
          cardSurface,
          StyleSheet.absoluteFill,
          // The tonal fill: a step darker than the top card and the page, so the stack reads on both.
          { backgroundColor: colors.fill },
          tilt,
        ]}
      >
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: colors.surface },
            lit,
          ]}
        />
      </Animated.View>
    </Animated.View>
  );
}

/** One thing to ask about, as `visits.pending` hands it out. */
export type Visit = FunctionReturnType<typeof api.visits.pending>[number];
type Answer = Rating | "notHeld";
// The three answers with a circle, best first. "War nicht da" is a quiet line under them.
const REACTIONS = [
  ["super", "thanks"],
  ["okay", "thumbUp"],
  ["no", "thumbDown"],
] as const;
// How the blob in the picture's corner takes each answer.
const TAKES: Record<Answer, BlobAct> = { super: "cheer", okay: "shrug", no: "droop", absent: "peek", notHeld: "peek" };

/**
 * The night's picture (the photo, or the category's brand art) with the day, the place and the title on it, white on
 * an ink fade. At least `visitCard.picture` high; large text makes it taller, so the picture is measured to fill it.
 */
function Night({ visit, meta, take }: { visit: Visit; meta: string; take?: BlobAct }) {
  const [aspect, setAspect] = useState<number>(visitCard.aspect);
  return (
    <View
      onLayout={({ nativeEvent: { layout } }) =>
        layout.height > 0 && setAspect(layout.width / layout.height)
      }
      style={{ minHeight: visitCard.picture, justifyContent: "flex-end" }}
    >
      <View style={StyleSheet.absoluteFill}>
        <Media
          image={visit.noImage ? null : visit.image}
          credit={visit.credit}
          creditTop
          crop={visit.crop}
          kind={visit.kind}
          seed={visit.eventId ?? visit.placeId ?? visit.key}
          categories={visit.categories}
          aspect={aspect}
        />
      </View>
      <View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          { backgroundImage: visitCard.scrim } as ViewStyle,
        ]}
      />
      {/* The blob sits in the corner, his hands over the picture's foot, and takes the answer (BRAND.md "The blob"). */}
      <View pointerEvents="box-none" style={{ position: "absolute", right: space.xs, bottom: -space.lg }}>
        <LiveBlob size={blob.size.visit} act={take} />
      </View>
      <View style={{ padding: space.lg, paddingRight: blob.size.visit, gap: space.xxs }}>
        {meta ? (
          <ThemedText variant="subhead" style={{ color: visitCard.meta }}>
            {meta}
          </ThemedText>
        ) : null}
        <ThemedText variant="displaySmall" style={{ color: visitCard.title }}>
          {visit.title}
        </ThemedText>
      </View>
    </View>
  );
}

// A guest's tap waits on the device for the sign-in (the web reloads on the way) and is sent right after it. Good for an hour.
const KEY = "mitda.visit";
const keep = (visit: Visit, rating: Answer) =>
  store.set(KEY, JSON.stringify({ visit, rating, until: Date.now() + HOUR }));
function take(): { visit: Visit; rating: Answer } | undefined {
  const kept = store.json<{ visit: Visit; rating: Answer; until: number } | null>(KEY, null);
  if (kept) store.set(KEY, "");
  return kept && kept.until > Date.now() ? kept : undefined;
}

/**
 * Up to three cards, one per thing the person probably went to (owner's pick "Memory", 2026-12-09): the night's picture
 * on top with the title on it, under it three round answers in one tap (Super, Okay, Nicht meins) and two quiet lines,
 * "War nicht da" and "Fand nicht statt" (which tells the admins). What follows an answer swaps in under the picture. Several lie as a stack, like shuffled cards (owner, 2026-12-08): the top one is asked,
 * the others lean out under it and come up one by one. When we only know of their interest (`sure` false), the card first asks "Warst du
 * dabei?" over "Ja" and "Nein" in the same round shape: "Nein" is "War nicht da", "Ja" shows the three answers. Guests see the card too (a fixed plan this device knows is over); their tap opens the
 * sign-in sheet and is saved once they are in. Nothing to ask: renders nothing. An answered card fades up and away,
 * the one under it straightens into its place while its content fades in, the stack's height glides to the new card's
 * (`Resize`), and after the last one the section folds away (`Fold`). Reduce Motion: cross-fades only.
 * `afterSuper`: what a card shows in place of the answers right after "War super" (the "Noch mal?" offer). The card
 * then stays until the offer calls `done`; without it the card leaves like after any other answer.
 * After a round night (`mates`), any answer but "War nicht da" and "Fand nicht statt" first swaps in "Gerne wieder?"
 * (`MatesAgain`): people before plans, and the offer follows once it is done.
 */
export function VisitCards({
  afterSuper,
}: {
  afterSuper?: (visit: Visit, done: () => void) => ReactNode;
}) {
  const { isAuthenticated } = useConvexAuth();
  const gate = useGate();
  const toast = useToast();
  const { run, error } = useRun();
  const reduce = useReducedMotion();
  // As the tab itself: on focus re-read the device's plans and the clock (by the hour, so the query stays cached).
  const [tokens, setTokens] = useState(rememberedPlans);
  const [now, setNow] = useState(thisHour);
  useFocusEffect(
    useCallback(() => {
      const next = rememberedPlans();
      setTokens((prev) => (prev.join() === next.join() ? prev : next));
      setNow(thisHour());
    }, []),
  );
  const [device] = useState(guestToken);
  const args = { tokens, guestToken: device, now };
  const pending = useKept(useQuery(api.visits.pending, args));
  // The card leaves with the tap; the server's answer only confirms it.
  const answer = useMutation(api.visits.answer).withOptimisticUpdate(
    (local, { visitId, token }) => {
      const shown = local.getQuery(api.visits.pending, args);
      if (shown)
        local.setQuery(
          api.visits.pending,
          args,
          shown.filter((x) =>
            visitId ? x.visitId !== visitId : x.token !== token,
          ),
        );
    },
  );
  // Answered "War super" with an offer to follow: these stay, in their place, until the offer is done.
  const [offers, setOffers] = useState<Visit[]>([]);
  // An offer or "Gerne wieder?" just closed: a calm moment for the store review (docs/tech/REVIEWS.md).
  const done = (key: string) => {
    setOffers((list) => list.filter((x) => x.key !== key));
    askReview();
  };
  // Asking "Gerne wieder?": card key → whether the "Noch mal?" offer comes after it.
  const [friends, setFriends] = useState<Record<string, boolean>>({});
  const friendsDone = (key: string) => {
    const offer = friends[key];
    setFriends(({ [key]: _, ...rest }) => rest);
    if (!offer) done(key);
  };
  // Said "Ja" to "Warst du dabei?": on the device until the rating is sent.
  const [went, setWent] = useState<string[]>([]);
  // The answer the blob is taking: the card waits for his reaction, then the answer goes (and the card with it).
  const [taking, setTaking] = useState<{ key: string; take: BlobAct }>();
  const answerWith = (visit: Visit, rating: Answer) => {
    if (taking?.key === visit.key) return;
    setTaking({ key: visit.key, take: TAKES[rating] });
    setTimeout(() => {
      setTaking(undefined);
      void send(visit, rating);
    }, reduce ? 0 : blob.react);
  };

  const send = async (visit: Visit, rating: Answer) => {
    if (!isAuthenticated) {
      keep(visit, rating);
      gate("visit");
      return;
    }
    const offer = rating === "super" && !!afterSuper;
    const ask =
      visit.mates.length > 0 && rating !== "absent" && rating !== "notHeld";
    if (offer || ask) setOffers((list) => [...list, visit]);
    if (ask) setFriends((map) => ({ ...map, [visit.key]: offer }));
    const sent = await run(
      () =>
        answer({
          visitId: visit.visitId ?? undefined,
          token: visit.token ?? undefined,
          guestToken: device,
          rating,
        }),
      offer
        ? undefined
        : t(rating === "notHeld" ? "visits.notHeldThanks" : "visits.thanks"),
    );
    if (!sent && (offer || ask)) {
      setFriends(({ [visit.key]: _, ...rest }) => rest);
      done(visit.key);
    }
    if (!sent) return;
    if (rating === "super") noteReview("super");
    if (rating === "no" || rating === "notHeld") noteReview(rating);
    // Nothing follows the card: it has left, ask now. Otherwise `done` asks once the follow-up closes.
    if (!offer && !ask) askReview();
  };
  // Signed in: send the tap that was waiting. After the effect, since `send` also updates the cards.
  useEffect(() => {
    const kept = isAuthenticated ? take() : undefined;
    if (kept) queueMicrotask(() => send(kept.visit, kept.rating));
  }, [isAuthenticated]); // eslint-disable-line react-hooks/exhaustive-deps -- once per sign-in
  // A card has no form to carry a status line: the reason shows as a toast (COMPONENTS.md "Feedback").
  useEffect(() => {
    if (error) toast.show(error);
  }, [error, toast]);

  const cards = [
    ...offers,
    ...(pending ?? []).filter((x) => !offers.some((o) => o.key === x.key)),
  ].sort(byEvidence);
  const allYesterday = cards.every((c) => c.yesterday);

  return (
    <Fold gap={pageContent.gap} style={{ gap: space.sm }}>
      {cards.length === 0 ? null : (
        <>
      <SectionHeader
        title={t(allYesterday ? "visits.title" : "visits.titleOlder")}
      />
      <View>
        {/* Nothing on the first frame: the stack is simply there. */}
        <LayoutAnimationConfig skipEntering>
        {/* Every card of the stack as a bare surface, from the back; the top one's content lies on its own. */}
        {cards
          .slice(0, 1 + cardStack.tilt.length)
          .map((visit, depth) => <Surface key={visit.key} depth={depth} />)
          .reverse()}
        <Resize style={clip}>
      {cards.slice(0, 1).map((visit) => {
        const offered = offers.some((o) => o.key === visit.key);
        const asking = visit.key in friends;
        const confirm = !visit.sure && !went.includes(visit.key);
        // The header already says "gestern" when every card is from last night.
        const when = allYesterday
          ? null
          : visit.yesterday
            ? t("visits.yesterday")
            : formatDay(Date.parse(`${visit.day}T12:00:00Z`));
        const meta = [
          when,
          visit.kind === "place" ? t("kind.place") : visit.placeName,
        ]
          .filter(Boolean)
          .join(" · ");
        return (
          // The answered card fades up and away, the next one's content fades in on its surface.
          <Animated.View
            key={visit.key}
            entering={fadeIn}
            exiting={reduce ? fadeOut : leaveUp}
            style={cardSurface}
          >
              <Night visit={visit} meta={meta} take={taking?.key === visit.key ? taking.take : undefined} />
              <View style={{ padding: space.lg }}>
              <Swap
                id={
                  asking
                    ? "friends"
                    : offered
                      ? "offer"
                      : confirm
                        ? "confirm"
                        : "ask"
                }
              >
                {asking ? (
                  <MatesAgain
                    visit={visit}
                    done={() => friendsDone(visit.key)}
                  />
                ) : offered ? (
                  afterSuper!(visit, () => done(visit.key))
                ) : confirm ? (
                  <View style={{ gap: space.sm }}>
                    <ThemedText variant="headline" style={{ textAlign: "center" }}>
                      {t("visits.confirm")}
                    </ThemedText>
                    <View style={{ flexDirection: "row", gap: space.sm }}>
                      <RoundChoice
                        icon="check"
                        label={t("visits.yes")}
                        accessibilityLabel={`${t("visits.confirm")} ${t("visits.yes")}, ${visit.title}`}
                        onPress={() => setWent((list) => [...list, visit.key])}
                      />
                      <RoundChoice
                        icon="close"
                        label={t("visits.no")}
                        accessibilityLabel={`${t("visits.confirm")} ${t("visits.no")}, ${visit.title}`}
                        onPress={() => answerWith(visit, "absent")}
                      />
                    </View>
                    <Button
                      variant="plain"
                      tone="secondaryLabel"
                      label={t("visits.notHeld")}
                      accessibilityLabel={`${t("visits.notHeld")}, ${visit.title}`}
                      onPress={() => answerWith(visit, "notHeld")}
                      style={{ alignSelf: "center" }}
                    />
                  </View>
                ) : (
                  <View style={{ gap: space.sm }}>
                    <View style={{ flexDirection: "row", gap: space.sm }}>
                      {REACTIONS.map(([rating, icon]) => (
                        <RoundChoice
                          key={rating}
                          icon={icon}
                          brand={rating === "super"}
                          label={t(`visits.short.${rating}`)}
                          accessibilityLabel={`${t(`visits.answer.${rating}`)}, ${visit.title}`}
                          onPress={() => answerWith(visit, rating)}
                        />
                      ))}
                    </View>
                    {/* The two ways out, quiet and side by side (they wrap at large text). After "Ja" they would contradict. */}
                    {visit.sure ? (
                      <View
                        style={{
                          flexDirection: "row",
                          flexWrap: "wrap",
                          justifyContent: "center",
                          columnGap: space.sm,
                        }}
                      >
                        {(["absent", "notHeld"] as const).map((rating) => {
                          const label = t(
                            rating === "absent"
                              ? "visits.answer.absent"
                              : "visits.notHeld",
                          );
                          return (
                            <Button
                              key={rating}
                              variant="plain"
                              tone="secondaryLabel"
                              label={label}
                              accessibilityLabel={`${label}, ${visit.title}`}
                              onPress={() => answerWith(visit, rating)}
                            />
                          );
                        })}
                      </View>
                    ) : null}
                  </View>
                )}
              </Swap>
              </View>
          </Animated.View>
        );
      })}
        </Resize>
        </LayoutAnimationConfig>
      </View>
        </>
      )}
    </Fold>
  );
}

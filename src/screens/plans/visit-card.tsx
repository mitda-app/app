// "Wie war's?" (docs/tech/VISITS.md): the question at the top of the Pläne tab, the morning after a night out.
import { useConvexAuth, useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { View } from "react-native";

import { api } from "@convex/_generated/api";
import { HOUR } from "@convex/lib/time";
import { byEvidence, RATINGS, type Rating } from "@convex/lib/visits";
import { Button } from "@/components/button";
import { Card, cardSurface, SectionHeader } from "@/components/card";
import { Appear, Swap } from "@/components/motion";
import { ThemedText } from "@/components/themed-text";
import { useToast } from "@/components/toast";
import { space } from "@/constants/theme";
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
// On the `Appear` around a card whose content swaps: the card's edge slides with what is below it (as in the tab).
const clip = {
  borderRadius: cardSurface.borderRadius,
  borderCurve: cardSurface.borderCurve,
  overflow: "hidden",
} as const;

/** One thing to ask about, as `visits.pending` hands it out. */
export type Visit = FunctionReturnType<typeof api.visits.pending>[number];
type Answer = Rating | "notHeld";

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
 * Up to three cards, one per thing the person probably went to: four answers in one tap, and a quiet "Fand nicht
 * statt" that tells the admins. When we only know of their interest (`sure` false), the card first asks "Warst du
 * dabei?": "Nein" is "War nicht da", "Ja" shows the other three. Guests see the card too (a fixed plan this device knows is over); their tap opens the
 * sign-in sheet and is saved once they are in. Nothing to ask: renders nothing. An answered card fades and what is
 * below slides up.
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
  if (cards.length === 0) return null;
  const allYesterday = cards.every((c) => c.yesterday);

  return (
    <Appear style={{ gap: space.sm }}>
      <SectionHeader
        title={t(allYesterday ? "visits.title" : "visits.titleOlder")}
      />
      {cards.map((visit) => {
        const offered = offers.some((o) => o.key === visit.key);
        const asking = visit.key in friends;
        const confirm = !visit.sure && !went.includes(visit.key);
        const ratings = visit.sure
          ? RATINGS
          : RATINGS.filter((rating) => rating !== "absent");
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
          <Appear key={visit.key} style={clip}>
            <Card>
              <View style={{ gap: space.xxs }}>
                {meta ? (
                  <ThemedText variant="subhead" tone="secondaryLabel">
                    {meta}
                  </ThemedText>
                ) : null}
                <ThemedText variant="title">{visit.title}</ThemedText>
              </View>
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
                  <View style={{ gap: space.xs }}>
                    <ThemedText variant="body">
                      {t("visits.confirm")}
                    </ThemedText>
                    <View style={{ flexDirection: "row", gap: space.sm }}>
                      <Button
                        variant="tonal"
                        label={t("visits.yes")}
                        accessibilityLabel={`${t("visits.confirm")} ${t("visits.yes")}, ${visit.title}`}
                        onPress={() => setWent((list) => [...list, visit.key])}
                        style={{ flexGrow: 1 }}
                      />
                      <Button
                        variant="tonal"
                        label={t("visits.no")}
                        accessibilityLabel={`${t("visits.confirm")} ${t("visits.no")}, ${visit.title}`}
                        onPress={() => send(visit, "absent")}
                        style={{ flexGrow: 1 }}
                      />
                    </View>
                    <Button
                      variant="plain"
                      tone="secondaryLabel"
                      label={t("visits.notHeld")}
                      accessibilityLabel={`${t("visits.notHeld")}, ${visit.title}`}
                      onPress={() => send(visit, "notHeld")}
                      style={{ alignSelf: "flex-start", paddingHorizontal: 0 }}
                    />
                  </View>
                ) : (
                  <View style={{ gap: space.xs }}>
                    <View
                      style={{
                        flexDirection: "row",
                        flexWrap: "wrap",
                        gap: space.sm,
                      }}
                    >
                      {ratings.map((rating) => (
                        <Button
                          key={rating}
                          variant="tonal"
                          label={t(`visits.answer.${rating}`)}
                          accessibilityLabel={`${t(`visits.answer.${rating}`)}, ${visit.title}`}
                          onPress={() => send(visit, rating)}
                          style={{ flexGrow: 1 }}
                        />
                      ))}
                    </View>
                    {/* Plain has no capsule, so no capsule padding: it lines up with the text above. After "Ja" it would contradict. */}
                    {visit.sure ? (
                      <Button
                        variant="plain"
                        tone="secondaryLabel"
                        label={t("visits.notHeld")}
                        accessibilityLabel={`${t("visits.notHeld")}, ${visit.title}`}
                        onPress={() => send(visit, "notHeld")}
                        style={{
                          alignSelf: "flex-start",
                          paddingHorizontal: 0,
                        }}
                      />
                    ) : null}
                  </View>
                )}
              </Swap>
            </Card>
          </Appear>
        );
      })}
    </Appear>
  );
}

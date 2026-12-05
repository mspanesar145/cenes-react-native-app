import { Avatar } from "./Events";
import { SafeAreaView } from "react-native-safe-area-context";
import { InvitationCard } from "./InvitationCard";
import { useContactSync, useContactName } from "./contacts/ContactSync";
import React, { useEffect, useState } from "react";
import {
  ScrollView,
  Text,
  Pressable,
  View,
  Image,
  Switch,
  Platform,
  Modal,
} from "react-native";
import DateTimePicker from "@react-native-community/datetimepicker";
import * as ImagePicker from "expo-image-picker";
import { Ionicons } from "@expo/vector-icons";
import { PredictiveCalendar } from "./PredictiveCalendar";
import { api, request, EventItem, Person, imageSource } from "../api/client";

import { S, C, Field, Button, ErrorText } from "../design/ui";
import { GuestSelectionScreen } from "./guests/GuestSelectionScreen";
import { SelectedMembers } from "./guests/SelectedMembers";
import { uniquePeople } from "./guests/guest.types";
async function listGuests(suffix: string): Promise<Person[]> {
  const all: Person[] = [];
  for (let page = 0; ; page++) {
    const batch = await request<Person[]>(
      `/api/v1/users/friends${suffix}?page=${page}&size=100`
    );
    if (!Array.isArray(batch)) throw new Error("Invalid guest response");
    all.push(...batch);
    if (batch.length < 100) return uniquePeople(all);
  }
}
function local(v: string) {
  const d = new Date(v);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16)
    .replace("T", " ");
}
export function EventForm({
  kind,
  event,
  existingMembers = [],
  ownerId,
  done,
}: {
  kind: "NORMAL" | "ME_TIME";
  event?: EventItem;
  existingMembers?: Person[];
  ownerId: string;
  done: () => Promise<void>;
}) {
  const contacts = useContactSync(),
    resolve = useContactName();
  const named = (p: Person) => ({ ...p, displayName: resolve(p) });
  const [title, T] = useState(event?.title || ""),
    [description, D] = useState(event?.description || ""),
    [location, L] = useState(event?.location || ""),
    [start, A] = useState(local(event?.startTime || new Date().toISOString())),
    [end, B] = useState(
      local(event?.endTime || new Date(Date.now() + 3600000).toISOString())
    ),
    [friends, F] = useState<Person[]>([]),
    [ids, I] = useState<string[]>(
      existingMembers
        .filter(
          (m) =>
            m.userId !== ownerId &&
            m.status !== "REMOVED" &&
            m.status !== "DECLINED"
        )
        .map((m) => m.userId)
    ),
    [error, E] = useState(""),
    [busy, Q] = useState(false);
  const [suggested, SetSuggested] = useState<Person[]>([]),
    [guestLoading, SetGuestLoading] = useState(false),
    [guestError, SetGuestError] = useState("");
  const [predict, P] = useState(false),
    [selecting, Select] = useState(false),
    [picker, Picker] = useState<{
      field: "start" | "end";
      mode: "date" | "time";
    } | null>(null);
  const people = [
    ...new Map(
      [...contacts.people, ...suggested, ...friends, ...existingMembers].map(
        (p) => [p.userId, named(p)]
      )
    ).values(),
  ];
  const [preview, Preview] = useState(false),
    [previewGuests, PreviewGuests] = useState(false);
  const [asset, Asset] = useState<ImagePicker.ImagePickerAsset | null>(null),
    [savedId, SavedId] = useState<string | null>(null);
  async function pick() {
    try {
      const r = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        quality: 0.7,
      });
      if (!r.canceled) Asset(r.assets[0]);
    } catch (e) {
      E((e as Error).message);
    }
  }
  async function loadGuests() {
    SetGuestLoading(true);
    SetGuestError("");
    const results = await Promise.allSettled([
      listGuests(""),
      listGuests("/suggested"),
    ]);
    if (results[0].status === "fulfilled")
      F(results[0].value.filter((p) => p.userId !== ownerId));
    if (results[1].status === "fulfilled")
      SetSuggested(results[1].value.filter((p) => p.userId !== ownerId));
    if (results.some((r) => r.status === "rejected"))
      SetGuestError("Some guest lists could not be loaded.");
    SetGuestLoading(false);
  }
  useEffect(() => {
    if (kind === "NORMAL") void loadGuests();
  }, [kind, event, ownerId]);
  const existingOnly = existingMembers.filter(
    (p) =>
      p.userId !== ownerId &&
      p.status !== "REMOVED" &&
      p.status !== "DECLINED" &&
      !friends.some((f) => f.userId === p.userId) &&
      !suggested.some((f) => f.userId === p.userId) &&
      !contacts.people.some((f) => f.userId === p.userId)
  );
  const sections = [
    {
      key: "existing",
      title: "Current guests",
      people: uniquePeople(existingOnly).map(named),
    },
    {
      key: "friends",
      title: "My Friends",
      people: uniquePeople(friends).map(named),
    },
    {
      key: "suggested",
      title: "Suggested Friends",
      people: uniquePeople(suggested)
        .filter((p) => !friends.some((f) => f.userId === p.userId))
        .map(named),
    },
    {
      key: "contacts",
      title: "My Contacts",
      people: uniquePeople(contacts.people)
        .filter(
          (p) =>
            p.userId !== ownerId &&
            !friends.some((f) => f.userId === p.userId) &&
            !suggested.some((f) => f.userId === p.userId)
        )
        .map(named),
    },
  ];
  async function save() {
    if (busy) return;
    E("");
    const a = new Date(start.replace(" ", "T")),
      b = new Date(end.replace(" ", "T"));
    if (
      !title.trim() ||
      !Number.isFinite(+a) ||
      !Number.isFinite(+b) ||
      b <= a
    ) {
      E("Enter a title and valid start/end dates.");
      return;
    }
    Q(true);
    try {
      const body = {
        title: title.trim(),
        description,
        startTime: a.toISOString(),
        endTime: b.toISOString(),
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        location: kind === "ME_TIME" ? null : location,
        visibility:
          kind === "ME_TIME"
            ? "PRIVATE"
            : event?.visibility || "SHARED_WITH_MEMBERS",
        recurrenceRule: event?.recurrenceRule || null,
      };
      let id = savedId || event?.id;
      if (!savedId) {
        if (event) await api.edit(event.id, body);
        else {
          const created = await api.create({
            ...body,
            eventType: kind,
            memberIds: kind === "ME_TIME" ? [] : ids,
          });
          id = created.id;
        }
        if (!id) throw new Error("Saved event did not return an ID");
        SavedId(id);
      }
      if (event && kind === "NORMAL" && id) {
        const current = await api.members(id);
        const active = current.filter(
          (m) =>
            m.userId !== ownerId && m.role !== "OWNER" && m.status !== "REMOVED"
        );
        const wanted = new Set(ids.filter((x) => x !== ownerId));
        for (const m of active) {
          if (m.status !== "DECLINED" && !wanted.has(m.userId))
            await request(
              `/api/v1/events/${id}/members/${encodeURIComponent(m.userId)}`,
              "DELETE"
            );
        }
        for (const uid of wanted) {
          if (!active.some((m) => m.userId === uid && m.status !== "DECLINED"))
            await request(`/api/v1/events/${id}/members`, "POST", {
              userId: uid,
            });
        }
      }
      if (asset && id) await api.uploadImage(id, asset);
      await done();
    } catch (e) {
      E((e as Error).message);
      if (preview) throw e;
    } finally {
      Q(false);
    }
  }
  const originalIds = existingMembers
    .filter(
      (m) =>
        m.userId !== ownerId &&
        m.status !== "REMOVED" &&
        m.status !== "DECLINED"
    )
    .map((m) => m.userId)
    .sort()
    .join(",");
  const changed =
    !event ||
    !!asset ||
    title !== event.title ||
    description !== (event.description || "") ||
    location !== (event.location || "") ||
    start !== local(event.startTime) ||
    end !== local(event.endTime) ||
    ids.slice().sort().join(",") !== originalIds ||
    !!savedId;
  return (
    <View style={{ flex: 1 }}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={S.content}
      >
        <Text style={S.title}>
          {event ? "Edit" : "Create"} {kind === "ME_TIME" ? "Me Time" : "Event"}
        </Text>
        <ErrorText error={error} />
        {savedId && (
          <Text style={S.muted}>
            Event details saved. Retry to finish remaining changes.
          </Text>
        )}
        {kind === "NORMAL" && (
          <Pressable
            onPress={pick}
            style={[
              S.card,
              { alignItems: "center", backgroundColor: "#fff0e4" },
            ]}
          >
            {asset || event?.imageUrl ? (
              <Image
                source={
                  asset ? { uri: asset.uri } : imageSource(event?.imageUrl)
                }
                style={{ width: "100%", height: 160, borderRadius: 12 }}
                resizeMode="cover"
              />
            ) : (
              <Ionicons name="image-outline" size={38} color={C.orange} />
            )}
            <Text style={S.body}>
              {asset || event?.imageUrl
                ? "Change event image"
                : "Choose event image"}
            </Text>
          </Pressable>
        )}
        <Field placeholder="Title" value={title} onChangeText={T} />
        <Field
          placeholder="Description"
          value={description}
          onChangeText={D}
          multiline
          numberOfLines={4}
          textAlignVertical="top"
          style={{ minHeight: 112 }}
        />
        {(["start", "end"] as const).map((field) => (
          <View key={field} style={{ gap: 6 }}>
            <Text style={S.heading}>
              {field === "start" ? "Starts" : "Ends"}
            </Text>
            <View style={S.row}>
              {(["date", "time"] as const).map((mode) => (
                <Pressable
                  key={mode}
                  style={[S.card, { flex: 1 }]}
                  onPress={() => Picker({ field, mode })}
                >
                  <Ionicons
                    name={mode === "date" ? "calendar-outline" : "time-outline"}
                    color={C.orange}
                    size={20}
                  />
                  <Text style={S.body}>
                    {mode === "date"
                      ? (field === "start" ? start : end).slice(0, 10)
                      : new Date(
                          (field === "start" ? start : end).replace(" ", "T")
                        ).toLocaleTimeString(undefined, {
                          hour: "numeric",
                          minute: "2-digit",
                        })}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
        ))}
        {picker && (
          <DateTimePicker
            value={
              new Date(
                (picker.field === "start" ? start : end).replace(" ", "T")
              )
            }
            mode={picker.mode}
            display={Platform.OS === "ios" ? "spinner" : "default"}
            onChange={(e, d) => {
              const current = picker;
              Picker(null);
              if (e.type === "dismissed" || !d) return;
              const old = current.field === "start" ? start : end;
              const value =
                current.mode === 'date'
                    ? local(d.toISOString()).slice(0, 10) + old.slice(10)
                    : old.slice(0, 10) + local(d.toISOString()).slice(10);
              if (current.field === "start") A(value);
              else B(value);
            }}
          />
        )}
        {kind === "NORMAL" ? (
          <>
            <Field placeholder="Location" value={location} onChangeText={L} />
            <View style={S.row}>
              <Text style={[S.heading, { flex: 1 }]}>
                Guests ({ids.length})
              </Text>
              {
                <Pressable
                  disabled={busy}
                  onPress={() => {
                    Select(true);
                  }}
                  style={[S.row, { padding: 8 }]}
                >
                  <Ionicons
                    name="person-add-outline"
                    size={22}
                    color={C.orange}
                  />
                  <Text style={S.body}>
                    {event ? "Edit guests" : "Add guests"}
                  </Text>
                </Pressable>
              }
            </View>
            <SelectedMembers
              ids={ids}
              people={people}
              onRemove={
                busy
                  ? undefined
                  : (id) => I((old) => old.filter((x) => x !== id))
              }
            />
            {selecting && (
              <GuestSelectionScreen
                sections={sections}
                initialIds={ids}
                onClose={() => Select(false)}
                onAdd={(next) => {
                  I(next);
                  Select(false);
                }}
                loading={guestLoading}
                error={guestError}
                onRetry={() => void loadGuests()}
              />
            )}
            <View style={S.row}>
              <Text style={[S.heading, { flex: 1 }]}>Predictive calendar</Text>
              <Switch
                value={predict}
                onValueChange={P}
                trackColor={{ true: C.orange }}
              />
            </View>
            <PredictiveCalendar
              enabled={predict}
              start={start}
              end={end}
              ids={ids}
              people={people}
              exclude={event?.id}
              choose={(d) => {
                A(d + start.slice(10));
                B(d + end.slice(10));
              }}
            />
          </>
        ) : (
          <Text style={S.muted}>Private · Others only see you as busy.</Text>
        )}
      </ScrollView>
      <View style={{ padding: 16, backgroundColor: "white" }}>
        {kind === "NORMAL" ? (
          <>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Preview Invitation"
              disabled={busy}
              onPress={() => {
                const a = new Date(start.replace(" ", "T")),
                  b = new Date(end.replace(" ", "T"));
                if (
                  !title.trim() ||
                  !Number.isFinite(+a) ||
                  !Number.isFinite(+b) ||
                  b <= a
                ) {
                  E("Enter a title and valid start/end dates.");
                  return;
                }
                E("");
                Preview(true);
              }}
              style={{
                backgroundColor: C.orange,
                borderRadius: 16,
                padding: 16,
                flexDirection: "row",
                alignItems: "center",
                gap: 10,
              }}
            >
              <Ionicons name="eye-outline" size={24} color="white" />
              <Text
                style={{
                  flex: 1,
                  color: "white",
                  fontWeight: "700",
                  fontSize: 16,
                  textAlign: "center",
                }}
              >
                Preview Invitation
              </Text>
              <Ionicons name="arrow-forward" size={22} color="white" />
            </Pressable>
            <Text
              style={{
                textAlign: "center",
                color: C.muted,
                fontSize: 12,
                marginTop: 8,
              }}
            >
              Review your invitation before saving
            </Text>
          </>
        ) : (
          <Button
            label={busy ? "Saving…" : "Save"}
            disabled={busy}
            onPress={() => void save()}
          />
        )}
      </View>
      <Modal
        visible={preview}
        animationType="fade"
        onRequestClose={() => {
          if (previewGuests) PreviewGuests(false);
          else if (!busy) Preview(false);
        }}
      >
        {previewGuests ? (
          <SafeAreaView style={{ flex: 1, backgroundColor: "#F5F7FB" }}>
            <View style={[S.row, { padding: 16 }]}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Back to preview"
                onPress={() => PreviewGuests(false)}
              >
                <Ionicons name="arrow-back" size={26} color={C.navy} />
              </Pressable>
              <Text style={S.heading}>Selected guests ({ids.length})</Text>
            </View>
            <ScrollView contentContainerStyle={S.content}>
              {ids.length === 0 && (
                <Text style={S.muted}>No guests selected.</Text>
              )}
              {ids.map((id) => {
                const person = people.find(p => p.userId === id) || {
                    userId: id,
                    displayName: 'Member',
                    profileImageUrl: undefined,
                    phoneNumber: undefined,
                };
                return (
                  <View key={id} style={[S.card, S.row]}>
                    <Avatar person={person} />
                    <View style={{ flex: 1 }}>
                      <Text style={S.body}>
                        {person.displayName || "Member"}
                      </Text>
                      <Text style={S.muted}>
                        {event
                          ? existingMembers.find((m) => m.userId === id)
                              ?.status || "Not invited yet"
                          : "Not invited yet"}
                      </Text>
                    </View>
                  </View>
                );
              })}
            </ScrollView>
          </SafeAreaView>
        ) : (
          <InvitationCard
            preview
            guests={() => PreviewGuests(true)}
            title={title}
            description={description}
            location={location}
            startTime={start.replace(" ", "T")}
            endTime={end.replace(" ", "T")}
            image={
              asset
                ? { uri: asset.uri }
                : event?.imageUrl
                ? imageSource(event.imageUrl)
                : undefined
            }
            busy={busy}
            onClose={() => Preview(false)}
            onLeft={() => Preview(false)}
            onRight={event ? undefined : save}
            edit={event ? () => Preview(false) : undefined}
            save={event && changed ? save : undefined}
          />
        )}
      </Modal>
    </View>
  );
}

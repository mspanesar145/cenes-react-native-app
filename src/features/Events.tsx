import {InvitationCard} from './InvitationCard';
import { useContactName } from "./contacts/ContactSync";
import { debugEventImage } from "../api/client";
import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  Image,
  Pressable,
  ScrollView,
  ActivityIndicator,
} from "react-native";
import { ImageViewer } from "../design/ImageViewer";
import { Ionicons } from "@expo/vector-icons";
import { EventItem, Person, imageSource } from "../api/client";
import { S, C } from "../design/ui";
export function date(v: string) {
  const d = new Date(v);
  return isNaN(d.getTime())
    ? v
    : d.toLocaleDateString(undefined, {
        weekday: "short",
        day: "numeric",
        month: "short",
        year: "numeric",
      });
}
export function time(v: string) {
  const d = new Date(v);
  return isNaN(d.getTime())
    ? v
    : d.toLocaleTimeString(undefined, {
        hour: "numeric",
        minute: "2-digit",
        hour12: true,
      });
}
export type EventTab="Accepted"|"Pending"|"Declined";
export function tabEvents(events:EventItem[],uid:string,tab:EventTab){return events.filter(e=>Date.parse(e.endTime)>Date.now()&&e.eventType!=="ME_TIME"&&e.eventStatus!=="DELETED"&&(e.ownerId===uid?tab==="Accepted":tab==="Accepted"?e.myInvitationStatus==="ACCEPTED":tab==="Declined"?e.myInvitationStatus==="DECLINED":["PENDING","TENTATIVE"].includes(e.myInvitationStatus||""))).sort((a,b)=>Date.parse(a.startTime)-Date.parse(b.startTime)||a.id.localeCompare(b.id));}
export function EventList({
  events,
  open,
  home,
  profile,
  meTime = false,
  eventTab = "Accepted", setEventTab, counts,
}: {
  events: EventItem[];
  open: (e: EventItem) => void;
  home: boolean;
  profile: Person;
  meTime?: boolean;
  counts?: {accepted:number;pending:number;declined:number}; eventTab?: EventTab; setEventTab?: (t:EventTab)=>void;
}) {
  const [filter, setFilter] = useState("Upcoming");
  const upcoming = events.filter(
    (e) => Date.parse(e.endTime) >= Date.now() && e.eventStatus !== "CANCELLED"
  );
  const list = !home&&!meTime ? tabEvents(events,profile.userId,eventTab) : home
    ? upcoming
    : events
        .slice()
        .sort((a, b) => Date.parse(a.startTime) - Date.parse(b.startTime))
        .filter(
          (e) =>
            filter === "All" ||
            (filter === "Upcoming" && upcoming.includes(e)) ||
            (filter === "Past" &&
              Date.parse(e.endTime) < Date.now() &&
              e.eventStatus !== "CANCELLED") ||
            (filter === "Created by me" && e.ownerId === profile.userId) ||
            (filter === "Invited" && e.ownerId !== profile.userId) ||
            (filter === "Cancelled" && e.eventStatus === "CANCELLED")
        );
  return (
    <ScrollView contentContainerStyle={S.content}>
      {home ? (
        <>
          <Text style={S.title}>
            Welcome{profile.displayName ? ", " + profile.displayName : ""}
          </Text>
          <Text style={S.muted}>Make time for what matters.</Text>
          <View style={S.row}>
            {[
              { label: "Upcoming", n: upcoming.length },
              { label: "My events", n: events.length },
            ].map((s) => (
              <View
                key={s.label}
                style={[S.card, { flex: 1, backgroundColor: "#FFF0E4" }]}
              >
                <Text style={S.title}>{s.n}</Text>
                <Text style={S.body}>{s.label}</Text>
              </View>
            ))}
          </View>
          <Text style={S.heading}>Upcoming events</Text>
        </>
      ) : (
        <>
          <Text style={S.title}>{meTime ? "My Me Time" : "My Events"}</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 8 }}
          >
            {!meTime ? (["Accepted","Pending","Declined"] as EventTab[]).map(t=><Pressable key={t} onPress={()=>setEventTab?.(t)} style={{padding:10,borderRadius:18,backgroundColor:eventTab===t?C.navy:"white"}}><Text style={{color:eventTab===t?"white":C.navy}}>{t} ({counts?.[t==='Accepted'?'accepted':t==='Pending'?'pending':'declined'] ?? tabEvents(events,profile.userId,t).length})</Text></Pressable>) : [
              "Upcoming",
              "Past",
              "Created by me",
              "Invited",
              "Cancelled",
              "All",
            ].map((t) => (
              <Pressable
                key={t}
                onPress={() => setFilter(t)}
                style={{
                  padding: 10,
                  borderRadius: 18,
                  backgroundColor: filter === t ? C.navy : "white",
                }}
              >
                <Text style={{ color: filter === t ? "white" : C.navy }}>
                  {t}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        </>
      )}
      {list.map((e) => (
        <Pressable key={e.id} onPress={() => open(e)} style={[S.card, S.row]}>
          {e.imageUrl ? (
            <Image
              source={imageSource(e.imageUrl)}
              style={{ width: 76, height: 82, borderRadius: 13 }}
            />
          ) : (
            <View
              style={{
                width: 76,
                height: 82,
                borderRadius: 13,
                backgroundColor: "#EAF0F8",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Ionicons name="calendar-outline" size={30} color={C.navy} />
            </View>
          )}
          <View style={{ flex: 1, gap: 5 }}>
            <Text style={S.heading}>{e.title}</Text>
            <Text style={S.muted}>{date(e.startTime)}</Text>
            <Text style={S.muted}>
              {time(e.startTime)} · {e.location || "Location not set"}
            </Text>
          </View>
          <Ionicons name="chevron-forward" color={C.muted} size={18} />
        </Pressable>
      ))}
      {!list.length && (
        <View style={S.card}>
          <Text style={S.body}>No events to show.</Text>
        </View>
      )}
    </ScrollView>
  );
}

export function Detail({
  event: e,
  members,
  profile,
  rsvp,
  chat,
  guests,
  busy,
  edit,
  share,
  sharing,
  close, next, previous, counter, nextEvent, previousEvent,
}: {
  event: EventItem;
  members: Person[];
  profile: Person;
  rsvp: (s: string) => Promise<void | boolean>;
  chat: () => void;
  guests: () => void;
  busy: boolean;
  edit?: () => void;
  share?: () => void;
  sharing?: boolean;
  close?:()=>void; next?:()=>Promise<void>; previous?:()=>Promise<void>; counter?:string; nextEvent?:EventItem; previousEvent?:EventItem;
}) {
  useEffect(() => {
    debugEventImage(e.id);
  }, [e.id]);
  const [modal, setModal] = useState<"image" | null>(null);
  const mine = members.find((m) => m.userId === profile.userId);
  const pending=!!mine&&['PENDING','TENTATIVE','ACCEPTED','DECLINED'].includes(mine.status||'')&&e.ownerId!==profile.userId&&(!e.eventStatus||e.eventStatus==='ACTIVE')&&Date.parse(e.endTime)>=Date.now();
  if(e.eventType!=='ME_TIME')return <InvitationCard key={e.id} title={e.title} description={e.description} location={e.location} googlePlaceId={e.googlePlaceId} locationType={e.locationType} startTime={e.startTime} endTime={e.endTime} image={e.imageUrl?imageSource(e.imageUrl):undefined} onClose={close} guests={guests} chat={mine?.status==='DECLINED'?undefined:chat} isOwner={e.ownerId===profile.userId} isFromEditMode={false} share={share} sharing={sharing} busy={busy} status={e.eventStatus==='CANCELLED'?'Cancelled':mine?.status} onLeft={e.ownerId===profile.userId?edit:pending&&mine?.status!=='DECLINED'?()=>rsvp('DECLINED'):undefined} onRight={pending&&mine?.status!=='ACCEPTED'?()=>rsvp('ACCEPTED'):undefined} onUp={next} onDown={previous} counter={counter} nextCard={nextEvent?{...nextEvent,image:nextEvent.imageUrl?imageSource(nextEvent.imageUrl):undefined}:undefined} previousCard={previousEvent?{...previousEvent,image:previousEvent.imageUrl?imageSource(previousEvent.imageUrl):undefined}:undefined}/>;

  return (
    <ScrollView contentContainerStyle={S.content}>
      {e.imageUrl && (
        <Pressable onPress={() => setModal("image")}>
          <View
            style={{
              width: "100%",
              height: 280,
              borderRadius: 20,
              overflow: "hidden",
              backgroundColor: "#233c65",
            }}
          >
            <Image
              source={imageSource(e.imageUrl)}
              resizeMode="cover"
              blurRadius={18}
              style={{ position: "absolute", width: "100%", height: "100%" }}
            />
            <View
              style={{
                position: "absolute",
                width: "100%",
                height: "100%",
                backgroundColor: "#0003",
              }}
            />
            <Image
              source={imageSource(e.imageUrl)}
              resizeMode="contain"
              style={{ width: "100%", height: "100%" }}
            />
            <View
              style={{
                position: "absolute",
                right: 10,
                bottom: 10,
                backgroundColor: "#0008",
                borderRadius: 18,
                padding: 8,
              }}
            >
              <Ionicons name="expand-outline" size={19} color="white" />
            </View>
          </View>
        </Pressable>
      )}
      <View style={S.row}>
        <Text style={[S.title, { flex: 1 }]}>{e.title}</Text>
        {edit && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Edit event"
            onPress={edit}
            style={{
              width: 44,
              height: 44,
              borderRadius: 22,
              backgroundColor: "#FFF0E4",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Ionicons name="pencil-outline" size={22} color="#B95B15" />
          </Pressable>
        )}
        {share && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Share invitation"
            disabled={sharing}
            onPress={share}
            style={{
              width: 44,
              height: 44,
              borderRadius: 22,
              backgroundColor: "#EAF0F8",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {sharing ? (
              <ActivityIndicator color={C.navy} />
            ) : (
              <Ionicons name="share-social-outline" size={22} color={C.navy} />
            )}
          </Pressable>
        )}
      </View>
      <View style={S.card}>
        <Text style={S.body}>{date(e.startTime)}</Text>
        <Text style={S.body}>
          {time(e.startTime)} – {time(e.endTime)}
        </Text>
        {!!e.location && <Text style={S.body}>{e.location}</Text>}
        {!!e.description && <Text style={S.muted}>{e.description}</Text>}
      </View>
      {mine &&
        e.ownerId !== profile.userId &&
        (!e.eventStatus || e.eventStatus === "ACTIVE") && (
          <View style={[S.card, S.row]}>
            <View style={{ flex: 1 }}>
              <Text style={S.body}>Your response</Text>
              <Text style={S.muted}>
                {mine.status === "ACCEPTED"
                  ? "Attending"
                  : ["DECLINED", "REJECTED"].includes(mine.status || "")
                  ? "Not attending"
                  : mine.status === "TENTATIVE"
                  ? "Tentative"
                  : "Pending"}
              </Text>
            </View>
            {busy && <ActivityIndicator color={C.orange} />}
            {(["ACCEPTED", "DECLINED"] as const).map((status) => {
              const accept = status === "ACCEPTED",
                active =
                  mine.status === status ||
                  (!accept && mine.status === "REJECTED"),
                color = accept ? "#168653" : "#DC2626";
              return (
                <Pressable
                  key={status}
                  accessibilityRole="button"
                  accessibilityLabel={
                    accept ? "Accept invitation" : "Reject invitation"
                  }
                  accessibilityState={{ selected: active, disabled: busy }}
                  disabled={busy || active}
                  onPress={() => rsvp(status)}
                  style={{
                    width: 46,
                    height: 46,
                    borderRadius: 23,
                    borderWidth: 1,
                    borderColor: color,
                    backgroundColor: active
                      ? color
                      : accept
                      ? "#EAF8F0"
                      : "#FFF0F0",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Ionicons
                    name={accept ? "checkmark" : "close"}
                    size={26}
                    color={active ? "white" : color}
                  />
                </Pressable>
              );
            })}
          </View>
        )}
      {e.eventType !== "ME_TIME" && (
        <Pressable style={[S.card, S.row]} onPress={guests}>
          <Ionicons name="people-outline" size={24} color={C.navy} />
          <Text style={S.body}>Guests</Text>
        </Pressable>
      )}
      {e.eventType !== "ME_TIME" && (
        <Pressable style={[S.card, S.row]} onPress={chat}>
          <Ionicons name="chatbubble-outline" size={24} color={C.navy} />
          <Text style={S.body}>Chat</Text>
        </Pressable>
      )}
      <ImageViewer
        visible={modal === "image"}
        source={imageSource(e.imageUrl)}
        onClose={() => setModal(null)}
      />
    </ScrollView>
  );
}
export function GuestList({
  members,
  profile,
  ownerId,
  close,
}: {
  members: Person[];
  profile: Person;
  ownerId?: string;
  close: () => void;
}) {
  const resolve = useContactName();
  const [tab, T] = useState("Accepted");
  const group = (m: Person) =>
    m.status === "ACCEPTED"
      ? "Accepted"
      : m.status === "DECLINED" || m.status === "REJECTED"
      ? "Rejected"
      : "Pending";
  const visibleMembers=members.filter(m=>m.status!=="REMOVED");
  const rows = visibleMembers.filter((m) => group(m) === tab);
  return (
    <View style={{ flex: 1 }}>
      <View style={[S.row, { padding: 16, backgroundColor: "white" }]}>
        <Pressable accessibilityLabel="Back" onPress={close}>
          <Ionicons name="arrow-back" size={24} color={C.navy} />
        </Pressable>
        <Text style={[S.heading, { flex: 1, textAlign: "center" }]}>
          Guest List
        </Text>
        <Pressable accessibilityLabel="Close" onPress={close}>
          <Ionicons name="close" size={24} color={C.navy} />
        </Pressable>
      </View>
      <View style={{ flexDirection: "row", padding: 12, gap: 4 }}>
        {["Accepted", "Rejected", "Pending"].map((t) => (
          <Pressable
            key={t}
            onPress={() => T(t)}
            style={{
              flex: 1,
              paddingVertical: 12,
              borderRadius: 12,
              backgroundColor: tab === t ? C.navy : "white",
              alignItems: "center",
            }}
          >
            <Text style={{ fontSize: 12, color: tab === t ? "white" : C.navy }}>
              {t} ({visibleMembers.filter((m) => group(m) === t).length})
            </Text>
          </Pressable>
        ))}
      </View>
      <ScrollView contentContainerStyle={S.content}>
        {rows.map((m) => {
          const p = m.userId === profile.userId ? { ...m, ...profile } : m;
          return (
            <View key={m.userId} style={[S.card, S.row]}>
              <Avatar person={p} />
              <View style={{ flex: 1 }}>
                <Text style={S.body}>
                  {m.userId === profile.userId ? "You" : resolve(p)}
                </Text>
                {m.userId === ownerId && <Text style={S.muted}>Organizer</Text>}
              </View>
              <Text style={S.muted}>
                {m.status === "TENTATIVE" ? "Tentative" : group(m)}
              </Text>
            </View>
          );
        })}
        {!rows.length && (
          <Text style={S.muted}>No {tab.toLowerCase()} guests.</Text>
        )}
      </ScrollView>
    </View>
  );
}
export function Avatar({
  person,
  size = 44,
}: {
  person: Person;
  size?: number;
}) {
  const resolve = useContactName();
  const [failed, setFailed] = useState(false);
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: "#eaf0f8",
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
      }}
    >
      {person.profileImageUrl && !failed ? (
        <Image
          source={imageSource(person.profileImageUrl)}
          style={{
            width: size,
            height: size,
          }}
          onError={(error) => {
            setFailed(true);
          }}
        />
      ) : (
        <Text style={S.heading}>{resolve(person).charAt(0).toUpperCase()}</Text>
      )}
    </View>
  );
}

import React, { useRef, useState, useEffect } from "react";
import {
  StatusBar,
  Linking,
  Alert,
  Animated,
  Easing,
  PanResponder,
  View,
  Text,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  AccessibilityInfo,
  ImageSourcePropType,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
type Neighbor = {
  title: string;
  image?: ImageSourcePropType;
  startTime: string;
  endTime: string;
  description?: string;
  location?: string;
};
type Props = {
  googlePlaceId?: string|null;
  locationType?: string|null;
  title: string;
  description?: string;
  location?: string;
  startTime: string;
  endTime: string;
  image?: ImageSourcePropType;
  preview?: boolean;
  editing?: boolean;
  isOwner?: boolean;
  isFromEditMode?: boolean;
  onLeft?: () => void | boolean | Promise<void | boolean>;
  onRight?: () => void | boolean | Promise<void | boolean>;
  onClose?: () => void;
  guests?: () => void;
  chat?: () => void;
  edit?: () => void;
  share?: () => void;
  sharing?: boolean;
  status?: string;
  busy?: boolean;
  onUp?: () => void | Promise<void>;
  onDown?: () => void | Promise<void>;
  counter?: string;
  nextCard?: Neighbor;
  previousCard?: Neighbor;
  save?: () => void | Promise<void>;
  onSaved?: () => void | Promise<void>;
};
function formatRange(start: string, end: string) {
  const a=new Date(start), b=new Date(end);
  if(!Number.isFinite(+a)||!Number.isFinite(+b)) return '';
  const date=(d:Date)=>d.toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'});
  const time=(d:Date)=>d.toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit',hour12:true});
  return `${date(a)} · ${time(a)} – ${a.toDateString()===b.toDateString()?'':date(b)+' · '}${time(b)}`;
}
export function InvitationCard(p: Props) {
  const insets = useSafeAreaInsets();
  const startDate = new Date(p.startTime), endDate = new Date(p.endTime);
  const validDates = Number.isFinite(+startDate) && Number.isFinite(+endDate);
  const dateLabel = (d:Date) => d.toLocaleDateString("en-GB",{day:"numeric",month:"short",year:"numeric"});
  const timeLabel = (d:Date) => d.toLocaleTimeString("en-US",{hour:"numeric",minute:"2-digit",hour12:true});
  const { width, height } = useWindowDimensions();
  const x = useRef(new Animated.Value(0)).current;
  const y = useRef(new Animated.Value(0)).current;
  const lock = useRef(false);
  const [working, W] = useState(false),
    [error, E] = useState("");
  const [saving, setSaving] = useState(false);
  const [celebrating, celebrate] = useState(false);
  const [details, showDetails] = useState(false);
  const detailOpacity = useRef(new Animated.Value(0)).current;
  const celebration = useRef(new Animated.Value(0)).current;
  const cardHeight = useRef(height);
  const dimensions = useRef({width,height}); dimensions.current = {width,height};
  const [reduced, setReduced] = useState(false);
  useEffect(()=>{let active=true; AccessibilityInfo.isReduceMotionEnabled().then(v=>{if(active)setReduced(v)}).catch(()=>{}); const sub=AccessibilityInfo.addEventListener("reduceMotionChanged",setReduced);return()=>{active=false;sub.remove();};},[]);
  const reducedRef=useRef(reduced); reducedRef.current=reduced;
  useEffect(()=>{Animated.timing(detailOpacity,{toValue:details?1:0,duration:reduced?0:220,useNativeDriver:true}).start();},[details,reduced,detailOpacity]);
  const canRight =
    !p.isOwner ||
    p.isFromEditMode === true ||
    (p.preview === true && p.isFromEditMode !== false)
      ? p.onRight
      : undefined;
  const latest = useRef(p);
  latest.current = { ...p, onRight: canRight };
  const [vertical, V] = useState(false);
  const reset = () =>
    Animated.parallel(
      [x, y].map((v) =>
        Animated.spring(v, {
          toValue: 0,
          useNativeDriver: true,
          mass: 2, damping: 28, stiffness: 140,
        })
      )
    ).start(() => V(false));
  async function act(right: boolean) {
    const q = latest.current;
    const fn = right ? q.onRight : q.onLeft;
    if (!fn || lock.current || q.busy) return;
    lock.current = true;
    W(true);
    E("");
    const saveAction = right && q.isOwner === true && q.preview === true;
    let completed = false;
    try {
      const finished = await new Promise<boolean>((resolve) =>
        Animated.timing(x, {
          toValue: (right ? 1 : -1) * Math.max(dimensions.current.width, dimensions.current.height) * 1.5,
          duration: reducedRef.current ? 0 : 500,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }).start(({ finished }) => resolve(finished))
      );
      if (!finished) return;
      if (saveAction) setSaving(true);
      // Successful actions replace or unmount this card. Never spring it back.
      completed = (await fn()) !== false;
      if (completed && saveAction && q.onSaved) {
        celebrate(true);
        await new Promise<void>(resolve=>Animated.timing(celebration,{toValue:1,duration:reducedRef.current?150:1000,easing:Easing.out(Easing.cubic),useNativeDriver:true}).start(()=>resolve()));
        await q.onSaved();
      }
    } catch (e) {
      E((e as Error).message || "Please try again");
    } finally {
      if (!completed) {
        setSaving(false); celebrate(false); celebration.setValue(0);
        reset();
        lock.current = false;
        W(false);
      }
    }
  }

  const axis = useRef<"x" | "y" | null>(null);
  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => !lock.current && !latest.current.busy && !!(latest.current.onLeft || latest.current.onRight || latest.current.onUp || latest.current.onDown),
      onMoveShouldSetPanResponder: (_, g) => !lock.current && !latest.current.busy && Math.max(Math.abs(g.dx), Math.abs(g.dy)) > 10,
      onMoveShouldSetPanResponderCapture: (_, g) =>
        !lock.current && !latest.current.busy && Math.max(Math.abs(g.dx), Math.abs(g.dy)) > 10 &&
        (Math.abs(g.dx) > Math.abs(g.dy) ? !!(g.dx>0?latest.current.onRight:latest.current.onLeft) : !!(g.dy<0?latest.current.onUp:latest.current.onDown)),
      onPanResponderGrant: () => {
        axis.current = null;
      },
      onPanResponderMove: (_, g) => {
        if (!axis.current) {
          axis.current = Math.abs(g.dx) > Math.abs(g.dy) ? "x" : "y";
          V(axis.current === "y");
        }
        if (axis.current === "x") {
          x.setValue(
            (g.dx > 0 ? latest.current.onRight : latest.current.onLeft)
              ? g.dx * 0.78
              : 0
          );
        } else
          y.setValue(
            (g.dy < 0 ? latest.current.onUp : latest.current.onDown)
              ? g.dy * 0.85
              : 0
          );
      },
      onPanResponderRelease: (_, g) => {
        if (
          axis.current === "x" &&
          Math.abs(g.dx) * 0.78 >= dimensions.current.width * 0.65 * (30/45) &&
          (g.dx > 0 ? latest.current.onRight : latest.current.onLeft)
        )
          void act(g.dx > 0);
        else if (axis.current === "y" && Math.abs(g.dy)*0.85 >= cardHeight.current*0.25) {
          const fn = g.dy < 0 ? latest.current.onUp : latest.current.onDown;
          if (!fn) {
            reset();
            return;
          }
          lock.current = true;
          W(true);
          Animated.timing(y, {
            toValue: g.dy < 0 ? -dimensions.current.height : dimensions.current.height,
            duration: reducedRef.current ? 0 : 450,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }).start(async () => {
            try {
              await fn();
            } catch (e) {
              E((e as Error).message); reset(); lock.current=false; W(false);
            }
          });
        } else reset();
      },
      onPanResponderTerminate: reset,
    })
  ).current;
  useEffect(
    () => () => {
      x.stopAnimation();
      y.stopAnimation();
    },
    [x, y]
  );
  const neighbor = (n: Neighbor | undefined, previous: boolean) =>
    n ? (
      <Animated.View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFillObject,
          {
            backgroundColor: "#17263d",
            transform: [
              {
                translateY: y.interpolate({
                  inputRange: previous ? [0, height] : [-height, 0],
                  outputRange: previous ? [-height, 0] : [0, height],
                  extrapolate: "clamp",
                }),
              },
            ],
          },
        ]}
      >
        {(
          <Image
            source={n.image || require("../../assets/default-invitation.jpg")}
            resizeMode="cover"
            style={StyleSheet.absoluteFillObject}
          />
        )}
        <LinearGradient
          pointerEvents="none"
          colors={["transparent", "#000e"]}
          style={StyleSheet.absoluteFillObject}
        />
        <View style={{ position: "absolute", bottom: 45, left: 18, right: 18 }}>
          <Text style={{ color: "white", fontSize: 32, fontWeight: "800" }}>
            {n.title}
          </Text>
          <Text style={styles.text}>{n.description}</Text>
          <Text style={styles.text}>
            {formatRange(n.startTime,n.endTime)}
          </Text>
          <Text style={styles.text}>{n.location}</Text>
        </View>
      </Animated.View>
    ) : null;
  const rotate = x.interpolate({
    inputRange: [-width * 0.65, 0, width * 0.65],
    outputRange: ["-45deg", "0deg", "45deg"],
    extrapolate: "clamp",
  });
  const icon = (
    name: React.ComponentProps<typeof Ionicons>["name"],
    label: string,
    fn?: () => void
  ) =>
    fn ? (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        disabled={working || p.busy || (label === "Share" && p.sharing)}
        onPress={fn}
        style={styles.icon}
      >
        <Ionicons
          name={name}
          size={22}
          color={
            name === "checkmark"
              ? "#4ade80"
              : name === "pencil-outline"
              ? "#FF913E"
              : "white"
          }
        />
      </Pressable>
    ) : null;
  return (
    <View
      onMoveShouldSetResponderCapture={pan.panHandlers.onMoveShouldSetResponderCapture}
      onResponderGrant={pan.panHandlers.onResponderGrant}
      onResponderMove={pan.panHandlers.onResponderMove}
      onResponderRelease={pan.panHandlers.onResponderRelease}
      onResponderTerminate={pan.panHandlers.onResponderTerminate}
      onResponderTerminationRequest={pan.panHandlers.onResponderTerminationRequest}
      style={{ flex: 1, backgroundColor: "#17263d", overflow: "hidden" }}
    >
      <StatusBar barStyle="light-content" backgroundColor="#17263d"/>
      {vertical && (
        <>
          {neighbor(p.previousCard, true)}
          {neighbor(p.nextCard, false)}
        </>
      )}
      {!vertical && !saving &&
        [false, true]
          .filter((right) => (right ? !!canRight : !!p.onLeft))
          .map((right) => (
            <Animated.View
              key={String(right)}
              pointerEvents="none"
              style={{
                position: "absolute",
                top: 112,
                width:64,height:64,borderRadius:32,borderWidth:2,
                borderColor:right?"#4ade80":p.isOwner?"#FF913E":"#FF5252",
                alignItems:"center",justifyContent:"center",
                left: right ? 24 : undefined,
                right: right ? undefined : 24,
                opacity: x.interpolate({
                  inputRange: right ? [width * 0.65/3-0.01, width * 0.65/3, width * 0.65*2/3] : [-width * 0.65*2/3,-width * 0.65/3,-width * 0.65/3+0.01],
                  outputRange: right ? [0, .55, 1] : [1, .55, 0],
                  extrapolate: "clamp",
                }),
              }}
            >
              <Ionicons
                name={
                  right ? "checkmark" : p.isOwner ? "pencil-outline" : "close"
                }
                size={32}
                color={right ? "#4ade80" : p.isOwner ? "#FF913E" : "#FF5252"}
              />
            </Animated.View>
          ))}
      <SafeAreaView style={{paddingHorizontal:6,paddingBottom:2}} edges={p.preview?["top","left","right"]:["left","right"]}><View style={{alignItems:"flex-end"}}>{icon("close", "Close", p.onClose)}</View></SafeAreaView>
      <Animated.View
        onLayout={e=>{cardHeight.current=e.nativeEvent.layout.height}}
        style={{
          flex: 1, marginHorizontal:6, marginBottom:6+(p.preview?insets.bottom:0), borderRadius:24, overflow:"hidden",
          backgroundColor: "#17263d",
          transform: [{ translateX: x }, { translateY: y }, { rotate }],
        }}
      >
        <View {...pan.panHandlers} collapsable={false} style={StyleSheet.absoluteFillObject}>
        {(
          <Image
            source={p.image || require("../../assets/default-invitation.jpg")}
            resizeMode="cover"
            style={StyleSheet.absoluteFillObject}
          />
        )}
        </View>
        {!p.image && <View pointerEvents="none" style={{position:"absolute",top:14,bottom:14,left:14,right:14,borderWidth:1,borderColor:"#C5A36A",borderRadius:18}}/>}
        {!p.image && !details && <View pointerEvents="none" style={{position:"absolute",top:24,bottom:90,left:30,right:30,justifyContent:"center",alignItems:"center"}}>
          <Text style={{color:"#D5B77D",fontSize:12,letterSpacing:3,textAlign:"center"}}>YOU ARE INVITED</Text>
          <View style={{width:72,height:1,backgroundColor:"#C5A36A",marginVertical:20}}/>
          <Text adjustsFontSizeToFit numberOfLines={4} style={{color:"white",fontSize:34,fontWeight:"600",textAlign:"center",fontFamily:"serif"}}>{p.title}</Text>
          <View style={{width:48,height:1,backgroundColor:"#C5A36A",marginVertical:20}}/>
          <Text style={{color:"#E9C77D",fontSize:16,textAlign:"center",lineHeight:24}}>{validDates?dateLabel(startDate):""}</Text>
          <Text style={{color:"#E9C77D",fontSize:16,textAlign:"center",lineHeight:24}}>{validDates?`${timeLabel(startDate)} – ${startDate.toDateString()===endDate.toDateString()?"":dateLabel(endDate)+" · "}${timeLabel(endDate)}`:""}</Text>
          {!!p.location && <Text numberOfLines={3} style={{color:"white",fontSize:16,textAlign:"center",marginTop:12}}>{p.location}</Text>}
        </View>}
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFillObject,{opacity:detailOpacity}]}>
        <LinearGradient
          pointerEvents="none"
          colors={["#0008", "transparent", "#0005", "#000e"]}
          locations={[0, 0.25, 0.48, 1]}
          style={StyleSheet.absoluteFillObject}
        />
        </Animated.View>
        <SafeAreaView pointerEvents="box-none" edges={p.preview?[]:["bottom"]} style={{flex:1,padding:12,justifyContent:"flex-end"}}>
          <Animated.View pointerEvents={details?"box-none":"none"} style={{opacity:detailOpacity,maxHeight:"65%"}}>
            <ScrollView scrollEnabled={false} style={{flexGrow:0}}>
              <Text style={{color:"white",fontSize:32,fontWeight:"800"}}>{p.title}</Text>
              {!!p.description&&<Text style={styles.text}>{p.description}</Text>}
              <Text style={styles.text}>{formatRange(p.startTime,p.endTime)}</Text>
              {!!p.location&&<Pressable onPress={()=>{const url="https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(p.location||"")+(p.locationType==="GOOGLE_MAPS"&&p.googlePlaceId?"&query_place_id="+encodeURIComponent(p.googlePlaceId):"");Linking.openURL(url).catch(()=>Alert.alert("Unable to open Google Maps"));}}><Text style={styles.text}>{p.location} · Open map</Text></Pressable>}
              {!!p.status&&!p.isOwner&&<Text style={styles.text}>{p.status}</Text>}
            </ScrollView>
          </Animated.View>
          {!!error&&<Text style={{color:"#ffb4b4"}}>{error}</Text>}
          <View style={{flexDirection:"row",justifyContent:"center",gap:16,marginTop:12}}>
            {icon("information-circle-outline","Toggle event details",()=>showDetails(v=>!v))}
            {icon("people-outline","Members",p.guests)}
            {icon("chatbubble-outline","Chat",p.chat)}
            {p.isOwner&&icon("share-social-outline","Share",p.share)}
          </View>
        </SafeAreaView>
      </Animated.View>
      {saving && <MagicSave p={p} success={celebrating} progress={celebration} reduced={reduced}/> }
    </View>
  );
}
const styles = StyleSheet.create({
  icon: { width:40,height:40,alignItems:"center",justifyContent:"center",borderWidth:1.2,borderColor:"white",borderRadius:20,backgroundColor:"#0007" },
  text: { color: "white", fontSize: 16, marginTop: 6, lineHeight: 21 },
});
function MagicSave({p,success,progress,reduced}:{p:Props;success:boolean;progress:Animated.Value;reduced:boolean}) {
 const rock=useRef(new Animated.Value(0)).current;
 useEffect(()=>{if(reduced||success){rock.stopAnimation();return;} const loop=Animated.loop(Animated.sequence([Animated.timing(rock,{toValue:1,duration:1100,easing:Easing.inOut(Easing.sin),useNativeDriver:true}),Animated.timing(rock,{toValue:0,duration:1100,easing:Easing.inOut(Easing.sin),useNativeDriver:true})]));loop.start();return()=>loop.stop();},[rock,reduced,success]);
 const {width,height}=useWindowDimensions();
 return <View accessibilityRole="progressbar" accessibilityLabel={success?"Event saved":p.editing?"Updating event":"Creating event"} style={[StyleSheet.absoluteFillObject,{backgroundColor:"#17263d",alignItems:"center",justifyContent:"center"}]}>
 <Animated.View style={{width:180,height:180,borderRadius:90,position:"absolute",backgroundColor:"#FF913E33",transform:[{scale:rock.interpolate({inputRange:[0,1],outputRange:[1,1.5]})}]}}/>
 <Animated.View style={{width:width*.48,height:Math.min(height*.32,width*.72),borderRadius:20,overflow:"hidden",borderWidth:1,borderColor:"#ffcf91",backgroundColor:"#263d5e",transform:[{translateY:rock.interpolate({inputRange:[0,1],outputRange:[0,-12]})},{rotate:rock.interpolate({inputRange:[0,1],outputRange:["-15deg","15deg"]})}]}}>
 {<Image source={p.image || require("../../assets/default-invitation.jpg")} resizeMode="cover" style={StyleSheet.absoluteFillObject}/>}
 <LinearGradient colors={["transparent","#000c"]} style={StyleSheet.absoluteFillObject}/><Text style={{position:"absolute",bottom:16,left:12,right:12,color:"white",fontSize:20,fontWeight:"800"}}>{p.title}</Text></Animated.View>
 {!success&&!reduced&&[0,1,2,3,4,5].map(i=><Animated.Text key={i} style={{position:"absolute",left:width/2+Math.cos(i*Math.PI/3)*width*.35,top:height*.40+Math.sin(i*Math.PI/3)*95,color:"#ffce90",fontSize:22,opacity:rock.interpolate({inputRange:[0,1],outputRange:i%2?[1,.2]:[.2,1]})}}>✦</Animated.Text>)}
 {success&&<Ionicons name="checkmark-circle" size={56} color="#4ade80" style={{marginTop:20}}/>}
 <Text style={{color:"white",fontSize:19,fontWeight:"700",marginTop:24}}>{success?(p.editing?"Event updated!":"Event created!"):(p.editing?"Updating your event…":"Creating your event…")}</Text>
 {success&&!reduced&&Array.from({length:p.editing?28:64},(_,i)=>{const side=i%2===0;const distance=width*(.25+(i%9)*.08);return <Animated.View key={i} pointerEvents="none" style={{position:"absolute",bottom:height*.22,left:side?8:width-16,width:7,height:11,borderRadius:2,backgroundColor:["#FF913E","#ffdc75","#fff","#4ade80"][i%4],opacity:progress.interpolate({inputRange:[0,.65,1],outputRange:[1,1,0]}),transform:[{translateX:progress.interpolate({inputRange:[0,1],outputRange:[0,side?distance:-distance]})},{translateY:progress.interpolate({inputRange:[0,.55,1],outputRange:[0,-height*(.25+(i%7)*.055),-height*.08]})},{rotate:progress.interpolate({inputRange:[0,1],outputRange:["0deg",`${(i%2?1:-1)*540}deg`]})}]}}/>;})}
 </View>;
}

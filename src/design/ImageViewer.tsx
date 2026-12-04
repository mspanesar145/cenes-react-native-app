import React, {useEffect, useRef, useState} from 'react';
import {ActivityIndicator, Image, Modal, PanResponder, Pressable, StatusBar, StyleSheet, Text, View, type ImageSourcePropType} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {Ionicons} from '@expo/vector-icons';

type Props = {visible: boolean; source?: ImageSourcePropType; onClose: () => void; title?: string};
type Pose = {scale: number; x: number; y: number};
const initial: Pose = {scale: 1, x: 0, y: 0};
const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

export function ImageViewer({visible, source, onClose, title = 'Event photo'}: Props) {
  const [pose, setPose] = useState<Pose>(initial);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const current = useRef(initial);
  const bounds = useRef({width: 0, height: 0});
  const photo = useRef({width: 0, height: 0});
  const close = useRef(onClose); close.current = onClose;
  const lastTap = useRef(0);
  const gesture = useRef({scale: 1, x: 0, y: 0, distance: 0, dx: 0, dy: 0, multi: false});
  function apply(p: Pose) {current.current = p; setPose(p);}
  function constrain(scale: number, x: number, y: number): Pose {
    const b = bounds.current, p = photo.current;
    const fit = p.width && p.height ? Math.min(b.width / p.width, b.height / p.height) : 1;
    const w = p.width ? p.width * fit : b.width, h = p.height ? p.height * fit : b.height;
    const mx = Math.max(0, (w * scale - b.width) / 2), my = Math.max(0, (h * scale - b.height) / 2);
    return {scale, x: clamp(x, -mx, mx), y: clamp(y, -my, my)};
  }
  useEffect(() => {if (visible) {apply(initial); setLoading(true); setFailed(false); lastTap.current = 0; photo.current = {width: 0, height: 0};}}, [visible]);
  const responder = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderGrant: () => {gesture.current = {...current.current, distance: 0, dx: 0, dy: 0, multi: false};},
    onPanResponderMove: (e, g) => {
      const t = e.nativeEvent.touches, a = gesture.current;
      if (t.length >= 2) {
        const d = Math.hypot(t[0].pageX-t[1].pageX, t[0].pageY-t[1].pageY);
        if (!a.distance) {a.distance = Math.max(1,d); a.scale = current.current.scale; a.x = current.current.x; a.y = current.current.y;}
        a.multi = true; apply(constrain(clamp(a.scale*d/a.distance,1,4),a.x,a.y));
      } else if (a.multi) {return;}
      else if (a.scale > 1) {apply(constrain(a.scale,a.x+g.dx,a.y+g.dy));}
      else {apply({scale:1,x:0,y:Math.max(0,g.dy)});}
    },
    onPanResponderRelease: (_e,g) => {
      const a = gesture.current;
      if (!a.multi && a.scale === 1 && g.dy > 100 && Math.abs(g.dy)>Math.abs(g.dx)) {apply(initial); close.current(); return;}
      if (!a.multi && Math.abs(g.dx)<8 && Math.abs(g.dy)<8) {
        const now = Date.now();
        if (now-lastTap.current<300) {apply(current.current.scale>1?initial:constrain(2.5,0,0));lastTap.current=0;return;}
        lastTap.current=now;
      } else {lastTap.current=0;}
      apply(constrain(current.current.scale,current.current.x,current.current.y));
    },
    onPanResponderTerminate: () => apply(constrain(current.current.scale,current.current.x,current.current.y)),
  })).current;
  return <Modal visible={visible} animationType="fade" presentationStyle="fullScreen" onRequestClose={onClose}>
    <SafeAreaView style={styles.root}>
      {visible && <StatusBar barStyle="light-content" backgroundColor="#000"/>}
      <View style={styles.header}><Text style={styles.title}>{title}</Text><Pressable accessibilityRole="button" accessibilityLabel="Close photo" onPress={onClose} style={styles.close}><Ionicons name="close" size={26} color="white"/></Pressable></View>
      <View style={styles.stage} onLayout={e=>{bounds.current=e.nativeEvent.layout;apply(constrain(current.current.scale,current.current.x,current.current.y));}} {...responder.panHandlers}>
        {visible && !!source && !failed && <Image source={source} resizeMode="contain" style={[styles.image,{transform:[{translateX:pose.x},{translateY:pose.y},{scale:pose.scale}]}]} onLoad={e=>{photo.current=e.nativeEvent.source;setLoading(false);}} onError={()=>{setLoading(false);setFailed(true);}}/>}
        {loading && !failed && !!source && <View pointerEvents="none" style={styles.center}><ActivityIndicator color="white"/></View>}
        {(failed || !source) && <View style={styles.center}><Text style={styles.hint}>Unable to load photo</Text></View>}
      </View>
      <Text style={styles.hint}>Pinch or double tap to zoom</Text>
    </SafeAreaView>
  </Modal>;
}
const styles=StyleSheet.create({root:{flex:1,backgroundColor:'#000'},header:{flexDirection:'row',alignItems:'center',paddingHorizontal:16,paddingVertical:8},title:{flex:1,color:'white',fontSize:16,fontWeight:'600'},close:{width:44,height:44,borderRadius:22,backgroundColor:'#ffffff26',alignItems:'center',justifyContent:'center'},stage:{flex:1,overflow:'hidden'},image:{width:'100%',height:'100%'},center:{...StyleSheet.absoluteFillObject,alignItems:'center',justifyContent:'center'},hint:{color:'#b8b8b8',textAlign:'center',fontSize:12,padding:12}});

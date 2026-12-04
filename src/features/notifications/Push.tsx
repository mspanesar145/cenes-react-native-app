import React,{useEffect,useRef,useState} from 'react';
import {AppState,Platform,PermissionsAndroid,Pressable,Text,View,Switch,Linking} from 'react-native';
import {getMessaging,getToken,onTokenRefresh,onMessage,onNotificationOpenedApp,getInitialNotification,deleteToken} from '@react-native-firebase/messaging';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import {request} from '../../api/client';
import {C,S,Button,ErrorText} from '../../design/ui';
const path='/api/v1/notifications';
const key='cenes.push.device';
let devicePromise:Promise<string>|undefined;
function device(){return devicePromise??=(async()=>{const old=await AsyncStorage.getItem(key);if(old)return old;const id=Crypto.randomUUID();await AsyncStorage.setItem(key,id);return id;})();}
let queue=Promise.resolve();let epoch=0;
function serial(fn:()=>Promise<void>){const p=queue.then(fn,fn);queue=p.catch(()=>{});return p;}
export async function unregisterPush(){epoch++;if(Platform.OS!=='android')return;await serial(async()=>{try{await request(`${path}/devices/${await device()}`,'DELETE');}catch(e){console.warn('[FCM] deregistration failed',String(e));}try{await deleteToken(getMessaging());}catch(e){console.warn('[FCM] token deletion failed',String(e));}});}
export type PushTarget={eventId?:string;notificationId?:string;category?:string;type?:string};
export function usePush(userId:string|undefined,refresh:()=>Promise<void>,open:(target:PushTarget)=>Promise<void>){
 const callbacks=useRef({refresh,open});callbacks.current={refresh,open};
 const [banner,setBanner]=useState<{title:string;target:PushTarget}|null>(null);const initial=useRef(false);
 useEffect(()=>{setBanner(null);if(!userId||Platform.OS!=='android')return;const g=++epoch;let active=true;const m=getMessaging();const valid=()=>active&&g===epoch;
 const register=(token?:string,prompt=false)=>serial(async()=>{if(!valid())return;let allowed=Number(Platform.Version)<33||await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS);if(!allowed&&prompt)allowed=await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS)===PermissionsAndroid.RESULTS.GRANTED;if(!valid())return;if(!allowed){await request(`${path}/devices/${await device()}`,'DELETE');return;}const t=token||await getToken(m);const id=await device();if(valid())await request(`${path}/devices/${id}`,'PUT',{token:t,platform:'ANDROID'});});
 const report=(e:unknown)=>console.warn('[FCM]',String(e));
 const target=(data:Record<string,unknown>|undefined):PushTarget=>({eventId:typeof data?.eventId==='string'?data.eventId:undefined,notificationId:typeof data?.notificationId==='string'?data.notificationId:undefined,category:typeof data?.category==='string'?data.category:undefined,type:typeof data?.type==='string'?data.type:undefined});
 const visit=(t:PushTarget)=>{if(valid())void callbacks.current.open(t).catch(report);};
 void register(undefined,true).catch(report);
 const a=onTokenRefresh(m,t=>{void register(t).catch(report)});const b=onMessage(m,msg=>{if(valid()){void callbacks.current.refresh();setBanner({title:msg.notification?.title||'New notification',target:target(msg.data)});}});const c=onNotificationOpenedApp(m,msg=>visit(target(msg.data)));const d=AppState.addEventListener('change',s=>{if(s==='active'&&valid())void register().catch(report)});
 if(!initial.current){initial.current=true;void getInitialNotification(m).then(msg=>{if(msg)visit(target(msg.data));}).catch(report);}
 return()=>{active=false;a();b();c();d.remove();};
 },[userId]);
 useEffect(()=>{if(!banner)return;const t=setTimeout(()=>setBanner(null),6000);return()=>clearTimeout(t)},[banner]);
 return {banner,dismiss:()=>setBanner(null),tap:()=>{if(banner){setBanner(null);void callbacks.current.open(banner.target).catch(e=>console.warn('[FCM]',String(e)));}}};
}
export function PushSettings(){const [enabled,E]=useState<boolean|null>(null),[busy,B]=useState(false),[error,X]=useState('');async function load(){B(true);try{E((await request<{enabled:boolean}>(path+'/push/preferences')).enabled);X('')}catch(e){X(String(e))}finally{B(false)}}useEffect(()=>{void load()},[]);async function update(v:boolean){B(true);try{E((await request<{enabled:boolean}>(path+'/push/preferences','PUT',{enabled:v})).enabled);X('')}catch(e){X(String(e))}finally{B(false)}}return <View style={S.content}><Text style={S.title}>Notification Settings</Text><View style={S.card}><View style={S.row}><View style={{flex:1}}><Text style={S.heading}>Allow push notifications</Text><Text style={S.muted}>Applies to all your devices. In-app notifications remain available.</Text></View><Switch disabled={busy||enabled===null} value={enabled===true} onValueChange={update} trackColor={{true:C.orange,false:'#CBD5E1'}}/></View></View><Button label="Device notification settings" onPress={()=>void Linking.openSettings()}/><ErrorText error={error}/>{enabled===null&&<Button label="Retry" onPress={load}/>}</View>}

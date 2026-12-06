import React,{createContext,useContext,useEffect,useRef,useState} from 'react';
import {AppState} from 'react-native';
import * as Contacts from 'expo-contacts';
import * as Crypto from 'expo-crypto';
import * as Localization from 'expo-localization';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {parsePhoneNumberFromString,CountryCode} from 'libphonenumber-js';
import {request,Person,ApiError} from '../../api/client';
type Entry={phoneNumber:string;contactRef:string};
type Match=Person&{contactRef:string};
type Status={version:number;enabled:boolean;lastSyncedAt:string|null};
type Snapshot={deviceId:string;enabled:boolean;version:number;entries:Entry[];dirty?:boolean;clearPending?:boolean;onboarded?:boolean;cached?:Partial<Pick<State,'book'|'checked'|'people'|'names'|'count'|'lastSyncedAt'>>};
export type LocalContact={phoneNumber:string;name:string;person?:Person};
type State={ready:boolean;onboarded:boolean;skip:()=>Promise<void>;book:LocalContact[];checked:boolean;enabled:boolean;busy:boolean;error:string;lastSyncedAt:string|null;people:Person[];names:Record<string,string>;count:number;sync:(enable?:boolean,manual?:boolean)=>Promise<void>;pause:()=>Promise<void>;clear:()=>Promise<void>};
const empty:State={ready:false,onboarded:false,skip:async()=>{},book:[],checked:false,enabled:false,busy:false,error:'',lastSyncedAt:null,people:[],names:{},count:0,sync:async()=>{},pause:async()=>{},clear:async()=>{}};
const Context=createContext(empty);
export const useContactSync=()=>useContext(Context);
export function useContactName(){const {names}=useContactSync();return (p:Person)=>names[p.userId]||p.displayName||'Member';}
export function ContactProvider({userId,children}:{userId?:string;children:React.ReactNode}){return <Session key={userId||'anonymous'} userId={userId}>{children}</Session>}
function Session({userId,children}:{userId?:string;children:React.ReactNode}){
 const [state,setState]=useState(empty);const active=useRef(true),locked=useRef(false),snapshot=useRef<Snapshot|null>(null);const key=`cenes.contacts.v1.${userId}`;
 const update=(p:Partial<State>)=>{if(active.current)setState(s=>({...s,...p}));};
 const check=()=>{if(!active.current)throw Error('Contact session ended');};
 async function persist(s:Snapshot){check();await AsyncStorage.setItem(key,JSON.stringify(s));snapshot.current=s;}
 async function get(){if(snapshot.current)return snapshot.current;const raw=await AsyncStorage.getItem(key);check();const s:Snapshot=raw?JSON.parse(raw):{deviceId:Crypto.randomUUID(),enabled:false,version:0,entries:[]};snapshot.current=s;return s;}
 async function refreshMatched(){
  if(!userId)return;
  const people=await request<Match[]>('/api/v1/users/contacts/matched');check();
  update({people});
 }
 const path=(s:Snapshot)=>`/api/v1/users/contacts/${s.deviceId}`;
 async function skip(){const s=await get();await persist({...s,onboarded:true});update({onboarded:true});try{await refreshMatched();}catch(e){update({error:(e as Error).message});}}
 async function sync(enable=false,manual=false){if(!userId||locked.current)return;locked.current=true;update({busy:true,error:''});try{
 let s=await get();if(s.clearPending){update({error:"Finish clearing contacts before syncing."});return;}if(!enable&&!manual&&!s.enabled)return;
 const permission=(enable||manual)?await Contacts.requestPermissionsAsync():await Contacts.getPermissionsAsync();check();
 if(!permission.granted||('accessPrivileges' in permission&&permission.accessPrivileges==='limited')){await persist({...s,cached:undefined});update({book:[],count:0,checked:false,names:{},error:'Full contact access is required. Existing server contacts are retained; clear sync to remove them.'});return;}
 if(enable){s={...s,enabled:true,onboarded:true};await persist(s);update({enabled:true,onboarded:true});}
 const book=new Map<string,string>();const region=(Localization.getLocales()[0]?.regionCode||undefined) as CountryCode|undefined;
 let offset=0;while(true){const page=await Contacts.getContactsAsync({fields:[Contacts.Fields.PhoneNumbers],pageSize:500,pageOffset:offset});check();for(const c of page.data){for(const p of c.phoneNumbers||[]){const parsed=parsePhoneNumberFromString(p.number||'',region);if(parsed?.isValid()&&!book.has(parsed.number))book.set(parsed.number,c.name||'');}}if(!page.hasNextPage)break;if(!page.data.length)throw Error('Incomplete phonebook read');offset+=page.data.length;}
 update({book:[...book].map(([phoneNumber,name])=>({phoneNumber,name})),checked:false,count:book.size});
 if(book.size>10000)throw Error('Contact sync supports up to 10,000 distinct numbers.');
 const base=path(s);let status=await request<Status>(base+'/status');check();
 if(s.dirty||status.version!==s.version||(!status.enabled&&s.entries.length)){await persist({...s,dirty:true});status=await request<Status>(base+`?expectedVersion=${status.version}`,'DELETE');check();s={...s,version:status.version,entries:[],dirty:false};await persist(s);}
 update({count:book.size});
 const existing=new Map(s.entries.map(e=>[e.phoneNumber,e]));const removed=s.entries.filter(e=>!book.has(e.phoneNumber));const added=[...book.keys()].filter(n=>!existing.has(n)).map(phoneNumber=>({phoneNumber,contactRef:Crypto.randomUUID()}));
 while(removed.length||added.length||!status.enabled){const r=removed.splice(0,500),a=added.splice(0,500-r.length);await persist({...s,dirty:true});check();status=await request<Status>(base+'/sync','POST',{expectedVersion:s.version,added:a,removed:r.map(e=>e.contactRef)});check();const ids=new Set(r.map(e=>e.contactRef));s={...s,version:status.version,entries:[...s.entries.filter(e=>!ids.has(e.contactRef)),...a],dirty:false};await persist(s);}
 const matches=await request<Match[]>(base+'/matched');check();const byRef=new Map(s.entries.map(e=>[e.contactRef,e.phoneNumber]));const matchedNumbers=new Map<string,Person>();const names:Record<string,string>={};const people=new Map<string,Person>();for(const m of matches){const number=byRef.get(m.contactRef);if(!number||!book.has(number)||m.userId===userId)continue;const name=book.get(number);if(name&&!names[m.userId])names[m.userId]=name;people.set(m.userId,m);matchedNumbers.set(number,m);}const cached={checked:true,book:[...book].map(([phoneNumber,name])=>({phoneNumber,name,person:matchedNumbers.get(phoneNumber)})),people:[...people.values()],names,lastSyncedAt:status.lastSyncedAt,count:book.size};await persist({...s,cached});update({checked:cached.checked,book:cached.book,names:cached.names,lastSyncedAt:cached.lastSyncedAt,count:cached.count});await refreshMatched();
 }catch(e){update({error:e instanceof ApiError&&e.status===429?'Sync rate limit reached. Will retry automatically.':(e as Error).message,names:{}});}finally{locked.current=false;update({busy:false});}}
 async function pause(){if(!userId||locked.current)return;locked.current=true;update({busy:true,error:""});try{const s=await get();await persist({...s,enabled:false,onboarded:true});update({enabled:false});}catch(e){update({error:(e as Error).message});}finally{locked.current=false;update({busy:false});}}
 async function clear(){if(!userId||locked.current)return;locked.current=true;update({busy:true,error:''});try{const s=await get();await persist({...s,enabled:false,dirty:true,clearPending:true,cached:undefined,onboarded:true});update({enabled:false,onboarded:true,book:[],checked:false,people:[],names:{},count:0});const status=await request<Status>(path(s)+'/status');check();const result=await request<Status>(path(s)+`?expectedVersion=${status.version}`,'DELETE');await persist({...s,enabled:false,onboarded:true,entries:[],version:result.version,dirty:false,clearPending:false,cached:undefined});update({lastSyncedAt:null});await refreshMatched();}catch(e){update({error:'Clear not confirmed by server. Retry Clear contacts. '+(e as Error).message});}finally{locked.current=false;update({busy:false});}}
 useEffect(()=>{active.current=true;if(!userId)return;void get().then(s=>{update({...s.cached,book:[],people:[],names:{},checked:false,ready:true,onboarded:s.onboarded??s.enabled,enabled:s.enabled});if(!s.clearPending)void refreshMatched().catch(e=>update({error:e.message}));if(s.clearPending)void clear();else if(s.enabled)void sync();else if(s.cached){void Contacts.getPermissionsAsync().then(permission=>{if(!permission.granted||("accessPrivileges" in permission&&permission.accessPrivileges==="limited")){update({book:[],count:0,names:{},checked:false});throw Error("Contact access unavailable");}return request<Match[]>(path(s)+'/matched');}).then(matches=>{if(locked.current||snapshot.current!==s)return;const byRef=new Map(s.entries.map(e=>[e.contactRef,e.phoneNumber]));const byNumber=new Map(matches.map(m=>[byRef.get(m.contactRef),m]));const book=(s.cached?.book||[]).map(p=>({...p,person:byNumber.get(p.phoneNumber)}));const people=[...new Map(book.filter(p=>p.person).map(p=>[p.person!.userId,p.person!])).values()];const names:Record<string,string>={};for(const p of book)if(p.person&&p.name)names[p.person.userId]=p.name;update({book,names,checked:true});}).catch(()=>{});}}).catch(e=>update({ready:true,error:e.message}));const sub=AppState.addEventListener('change',v=>{if(v==='active'){void sync();void refreshMatched().catch(e=>update({error:e.message}));}});const timer=setInterval(()=>{if(AppState.currentState==='active'){void sync();void refreshMatched().catch(e=>update({error:e.message}));}},60000);return()=>{active.current=false;sub.remove();clearInterval(timer)}},[userId]);
 return <Context.Provider value={{...state,sync,clear,skip,pause}}>{children}</Context.Provider>;
}

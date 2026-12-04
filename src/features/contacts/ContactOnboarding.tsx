import React from 'react';
import {View,Text,ScrollView,Pressable} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import {S,C,Header,Button,Loading,ErrorText} from '../../design/ui';
import {useContactSync} from './ContactSync';
export function ContactOnboarding({children}:{children:React.ReactNode}){
 const c=useContactSync();
 if(!c.ready)return <View style={{flex:1,justifyContent:'center'}}><Loading/></View>;
 if(c.onboarded)return <>{children}</>;
 return <><Header/><ScrollView contentContainerStyle={[S.content,{flexGrow:1,justifyContent:'center',gap:22}]}><View style={{alignSelf:'center',backgroundColor:'#FFF0E4',borderRadius:80,padding:32}}><Ionicons name="people-outline" size={72} color={C.orange}/></View><Text style={[S.title,{textAlign:'center'}]}>Find your people on Cenes</Text><Text style={[S.body,{textAlign:'center'}]}>Discover friends and invite them to your events.</Text>{['Find contacts already on Cenes','Keep your contacts automatically updated','Phone numbers are sent for matching. Names stay on your device.'].map(t=><View key={t} style={S.row}><Ionicons name="checkmark-circle-outline" color={C.orange} size={24}/><Text style={[S.body,{flex:1}]}>{t}</Text></View>)}<ErrorText error={c.error}/><Button label={c.busy?'Requesting access…':'Sync my contacts'} disabled={c.busy} onPress={()=>void c.sync(true)}/><Pressable disabled={c.busy} onPress={()=>void c.skip().catch(()=>{})}><Text style={[S.body,{textAlign:'center',padding:12}]}>Skip for now</Text></Pressable><Text style={[S.muted,{textAlign:'center'}]}>Change your preference anytime in My Contacts settings.</Text></ScrollView></>;
}

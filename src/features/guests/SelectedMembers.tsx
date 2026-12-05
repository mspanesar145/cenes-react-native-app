import React from 'react';
import {ScrollView,View,Text,Pressable} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import {Avatar} from '../Events';
import {C,S} from '../../design/ui';
import type {Person} from '../../api/client';
export function SelectedMembers({ids,people,onRemove}:{ids:string[];people:Person[];onRemove?:(id:string)=>void}){
 return <ScrollView horizontal nestedScrollEnabled showsHorizontalScrollIndicator={true} keyboardShouldPersistTaps="handled" style={{width:"100%",flexGrow:0}} contentContainerStyle={{gap:12,paddingTop:8,paddingRight:8,paddingBottom:8}}>{ids.map(id=>{const p=people.find(x=>x.userId===id)||{userId:id};return <View key={id} style={{width:72,alignItems:'center',gap:4}}><View style={{borderWidth:1,borderColor:C.orange,borderRadius:28,padding:2}}><Avatar person={p} size={46}/>{onRemove&&<Pressable onPress={()=>onRemove(id)} accessibilityRole="button" accessibilityLabel={'Remove '+(p.displayName||'member')} hitSlop={8} style={{position:'absolute',right:-6,top:-6,backgroundColor:C.navy,borderRadius:12,width:24,height:24,borderWidth:2,borderColor:'white',alignItems:'center',justifyContent:'center'}}><Ionicons name="close" size={14} color="white"/></Pressable>}</View><Text numberOfLines={1} style={S.muted}>{p.displayName||'Member'}</Text></View>})}</ScrollView>;
}

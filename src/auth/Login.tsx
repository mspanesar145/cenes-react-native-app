import React, {useMemo, useState, useEffect} from 'react';
import {View, Text, ScrollView, KeyboardAvoidingView, Platform, Keyboard, Modal, Pressable, FlatList, StyleSheet} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {Ionicons} from '@expo/vector-icons';
import {getLocales} from 'expo-localization';
import {getCountries, getCountryCallingCode, parsePhoneNumberFromString, CountryCode} from 'libphonenumber-js';
import {api, saveSession} from '../api/client';
import {Logo, Button, Field, S, C, ErrorText} from '../design/ui';

const codes = getCountries();
const names = typeof Intl.DisplayNames === 'function' ? new Intl.DisplayNames(['en'], {type:'region'}) : undefined;
const countries = codes.map(code => ({code, name:names?.of(code) || code, dial:'+'+getCountryCallingCode(code)})).sort((a,b)=>a.name.localeCompare(b.name));
const flag = (code:string) => String.fromCodePoint(...Array.from(code,c=>127397+c.charCodeAt(0)));
function initialCountry():CountryCode {
  const region = getLocales()[0]?.regionCode?.toUpperCase() as CountryCode | undefined;
  return region && codes.includes(region) ? region : 'IN';
}
export function Login({onLogin}:{onLogin:()=>Promise<void>}) {
  const [country,setCountry]=useState<CountryCode>(initialCountry);
  const [phone,setPhone]=useState(''), [otp,setOtp]=useState(''), [sentTo,setSentTo]=useState(''), [busy,setBusy]=useState(false), [error,setError]=useState('');
  const [open,setOpen]=useState(false), [search,setSearch]=useState('');
  const [keyboardOpen,setKeyboardOpen]=useState(false);
  useEffect(()=>{const show=Keyboard.addListener('keyboardDidShow',()=>setKeyboardOpen(true));const hide=Keyboard.addListener('keyboardDidHide',()=>setKeyboardOpen(false));return()=>{show.remove();hide.remove();};},[]);
  const selected=countries.find(c=>c.code===country)!;
  const filtered=useMemo(()=>{const q=search.trim().toLowerCase();return countries.filter(c=>!q||c.name.toLowerCase().includes(q)||c.code.toLowerCase().includes(q)||c.dial.includes(q));},[search]);
  async function submit(){
    if(busy)return;
    setBusy(true);setError('');
    try {
      if(!sentTo){
        const parsed=parsePhoneNumberFromString(phone.trim(),{defaultCountry:country,extract:false});
        if(!parsed?.isValid())throw new Error('Enter a valid mobile number.');
        if(parsed.countryCallingCode!==getCountryCallingCode(country))throw new Error('Select the country matching your phone number.');
        await api.otp(parsed.number);setSentTo(parsed.number);
      }else{
        if(!otp.trim())throw new Error('Enter the verification code.');
        const t=await api.verify(sentTo,otp.trim());if(!t.accessToken)throw new Error('Missing access token');await saveSession(t);await onLogin();
      }
    }catch(e){setError(String((e as Error).message));}finally{setBusy(false);}
  }
  return <KeyboardAvoidingView style={S.page} behavior={Platform.OS==='ios'?'padding':undefined}>
    <ScrollView style={{flex:1}} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={{...S.content,flexGrow:1,justifyContent:keyboardOpen?'flex-start':'center',paddingBottom:32}}>
      <View style={{alignItems:'center',marginBottom:keyboardOpen?4:20}}><Logo size={keyboardOpen?60:100}/></View>
      <Text style={S.title}>{sentTo?'Verify your number':'Welcome'}</Text>
      <Text style={S.muted}>{sentTo?`Enter the code sent to ${sentTo}.`:'Make time for what matters.'}</Text>
      <Text style={S.body}>Mobile number</Text>
      <View style={styles.phoneRow}>
        <Pressable accessibilityRole="button" accessibilityLabel={`Country: ${selected.name}, ${selected.dial}`} disabled={!!sentTo||busy} onPress={()=>{setSearch('');setOpen(true);}} style={styles.countryButton}>
          <Text style={styles.flag}>{flag(country)}</Text><Text style={S.body}>{selected.dial}</Text><Ionicons name="chevron-down" size={16} color={C.muted}/>
        </Pressable>
        <Field value={phone} onChangeText={setPhone} editable={!sentTo&&!busy} keyboardType="phone-pad" autoComplete="tel-national" placeholder="Mobile number" style={{flex:1,borderWidth:0,backgroundColor:'transparent',paddingHorizontal:12}}/>
      </View>
      {!!sentTo&&<Field value={otp} onChangeText={setOtp} keyboardType="number-pad" placeholder="Verification code" editable={!busy}/>}
      <ErrorText error={error}/><Button label={busy?'Please wait…':sentTo?'Verify OTP':'Send OTP'} onPress={submit} disabled={busy}/>
      {!!sentTo&&<Pressable disabled={busy} onPress={()=>{setSentTo('');setOtp('');setError('');}} style={{alignItems:'center',padding:12}}><Text style={S.body}>Change number / resend</Text></Pressable>}
    </ScrollView>
    <Modal visible={open} animationType="slide" onRequestClose={()=>setOpen(false)}>
      <SafeAreaView style={S.page}>
        <View style={{padding:20,gap:14}}><View style={S.row}><Text style={[S.heading,{flex:1}]}>Select country</Text><Pressable accessibilityLabel="Close country selector" onPress={()=>setOpen(false)} hitSlop={10}><Ionicons name="close" size={26} color={C.navy}/></Pressable></View><Field value={search} onChangeText={setSearch} placeholder="Search country or code" autoCorrect={false}/></View>
        <FlatList data={filtered} keyExtractor={item=>item.code} keyboardShouldPersistTaps="handled" contentContainerStyle={{paddingHorizontal:20,paddingBottom:20}} ListEmptyComponent={<Text style={S.muted}>No matching countries</Text>} renderItem={({item})=><Pressable accessibilityRole="radio" accessibilityState={{selected:item.code===country}} onPress={()=>{setCountry(item.code);setError('');setOpen(false);}} style={[styles.countryRow,item.code===country&&{backgroundColor:'#FFF0E4'}]}><Text style={styles.flag}>{flag(item.code)}</Text><Text style={[S.body,{flex:1}]}>{item.name}</Text><Text style={S.muted}>{item.dial}</Text>{item.code===country&&<Ionicons name="checkmark-circle" size={20} color={C.orange}/>}</Pressable>}/>
      </SafeAreaView>
    </Modal>
  </KeyboardAvoidingView>;
}
const styles=StyleSheet.create({phoneRow:{flexDirection:'row',alignItems:'center',backgroundColor:'white',borderWidth:1,borderColor:C.line,borderRadius:14},countryButton:{flexDirection:'row',alignItems:'center',gap:6,paddingHorizontal:12,paddingVertical:14,borderRightWidth:1,borderRightColor:C.line},flag:{fontSize:23},countryRow:{flexDirection:'row',alignItems:'center',gap:12,padding:14,borderRadius:12,marginBottom:4}});

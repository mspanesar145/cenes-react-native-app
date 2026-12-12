import * as SecureStore from 'expo-secure-store';
export const BASE='https://d3pyhea3pf3db8.cloudfront.net';
export type Tokens={accessToken:string;refreshToken?:string};
export type Person={userId:string;displayName?:string;profileImageUrl?:string;phoneNumber?:string;status?:string;role?:string;allowPhoneDiscovery?:boolean};
export type CalendarSource='CENES'|'GOOGLE'|'OUTLOOK'|'APPLE';
export type LocationType='CUSTOM'|'GOOGLE_MAPS'|'MOCK';
export type EventItem={id:string;title:string;startTime:string;endTime:string;description?:string;location?:string;locationType?:LocationType|null;googlePlaceId?:string|null;imageUrl?:string;ownerId?:string;eventStatus?:string;eventType?:string;visibility?:string;status?:string;timezone?:string;recurrenceRule?:string;myInvitationStatus?:string;source?:CalendarSource;calendarRef?:{accountId:string;calendarId:string;eventId:string}};
export type Message={id:string;sequence:number;senderId:string;content:string;createdAt:string;type?:string};
let tokens:Tokens|null=null; let refreshing:Promise<void>|null=null; let generation=0;
export async function saveSession(t:Tokens|null){generation++;tokens=t;if(t)await SecureStore.setItemAsync('cenes.session',JSON.stringify(t));else await SecureStore.deleteItemAsync('cenes.session');}
export async function restoreSession(){const raw=await SecureStore.getItemAsync('cenes.session');if(raw){const t=JSON.parse(raw);if(typeof t.accessToken==='string')tokens=t;}return !!tokens;}
export class ApiError extends Error{constructor(public status:number,message:string){super(message);}}
export async function request<T>(path:string,method='GET',body?:unknown,auth=true,retry=true):Promise<T>{
 const old=tokens, epoch=generation;const headers:Record<string,string>={Accept:'application/json'};if(body!==undefined&&!(body instanceof FormData))headers['Content-Type']='application/json';if(auth&&old)headers.Authorization=`Bearer ${old.accessToken}`;
 const controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),path.startsWith('/api/v1/ai/')?125000:20000);let response:Response;let raw:string;try{response=await fetch(BASE+path,{method,headers,body:body===undefined?undefined:body instanceof FormData?body:JSON.stringify(body),signal:controller.signal});raw=await response.text();}finally{clearTimeout(timeout);}
 if(auth&&epoch!==generation&&tokens===null)throw new Error('Session ended');
 if(response.status===401&&auth&&retry&&old?.refreshToken&&tokens){if(tokens!==old)return request<T>(path,method,body,true,false);if(!refreshing){refreshing=request<Tokens>('/api/v1/auth/token/refresh','POST',{refreshToken:old.refreshToken},false,false).then(async t=>{if(!t.accessToken)throw new Error('Invalid refresh response');if(tokens===old)await saveSession({...t,refreshToken:t.refreshToken||old.refreshToken});}).finally(()=>{refreshing=null;});}await refreshing;if(!tokens)throw new Error('Session ended');return request<T>(path,method,body,true,false);}
 let data:any;try{data=raw?JSON.parse(raw):undefined;}catch{data=raw;}if(!response.ok)throw new ApiError(response.status,data?.message||data?.detail||`Request failed (${response.status})` + ` · ${method} ${path}`);return data as T;
}
export type Availability={availabilityPercentage:number;actualAvailabilityPercentage?:number;members:{userId:string;status:string}[]};
export const api={monthly:(body:unknown)=>request<{days:{date:string;availability:Availability}[]}>('/api/v1/availability/monthly','POST',body),uploadImage:(id:string,asset:{uri:string;fileName?:string|null;mimeType?:string|null})=>{const data=new FormData();data.append('file',{uri:asset.uri,name:asset.fileName||'event.jpg',type:asset.mimeType||'image/jpeg'} as any);return request(`/api/v1/events/${id}/image`,'POST',data);},enrichMembers:async(members:Person[])=>{let friends:Person[]=[];try{const r=await request<any>('/api/v1/users/friends?page=0&size=100');friends=Array.isArray(r)?r:r.content||[];}catch{}return members.map(m=>({...friends.find(f=>f.userId===m.userId),...m,displayName:m.displayName||friends.find(f=>f.userId===m.userId)?.displayName,profileImageUrl:m.profileImageUrl||friends.find(f=>f.userId===m.userId)?.profileImageUrl}));},otp:(phoneNumber:string)=>request('/api/v1/auth/otp/request','POST',{phoneNumber},false),verify:(phoneNumber:string,otp:string)=>request<Tokens>('/api/v1/auth/otp/verify','POST',{phoneNumber,otp},false),profile:()=>request<Person>('/api/v1/users/me'),invitationCounts:()=>request<{accepted:number;pending:number;declined:number}>('/api/v1/events/me/invitation-counts'),events:async(view?:'TIMELINE'|'INVITATIONS'|'ME_TIME')=>{const rows=new Map<string,EventItem>();for(let page=0;;page++){const r=await request<{content:EventItem[];last?:boolean;totalPages?:number}>(`/api/v1/events/me?page=${page}&size=100&includeDeclined=true${view==='TIMELINE'?'&view=TIMELINE':view==='INVITATIONS'?'&view=INVITATIONS&period=UPCOMING':view==='ME_TIME'?'&eventType=ME_TIME':''}`);for(const e of r.content)rows.set(e.id,{...e,source:'CENES',eventStatus:e.status||e.eventStatus});if(r.last||r.content.length<100||(r.totalPages!==undefined&&page+1>=r.totalPages))break;}return {content:[...rows.values()]};},create:(body:unknown)=>request<EventItem>('/api/v1/events','POST',body),edit:(id:string,body:unknown)=>request<EventItem>(`/api/v1/events/${id}`,'PUT',body),remove:(id:string)=>request(`/api/v1/events/${id}`,'DELETE'),event:(id:string)=>request<EventItem>(`/api/v1/events/${id}`),members:(id:string)=>request<Person[]>(`/api/v1/events/${id}/members`),friends:()=>request<Person[]>('/api/v1/users/friends?page=0&size=100'),rsvp:(id:string,status:string)=>request(`/api/v1/events/${id}/rsvp`,'POST',{status}),messages:(id:string)=>request<Message[]>(`/api/v1/events/${id}/chat/messages?size=100`),send:(id:string,content:string,clientId:string)=>request(`/api/v1/events/${id}/chat/messages`,'POST',{content,clientId}),read:(id:string,sequence:number)=>request(`/api/v1/events/${id}/chat/read`,'POST',{sequence}),mute:(id:string,mutedUntil:string|null)=>request(`/api/v1/events/${id}/chat/preferences`,'PUT',{mutedUntil})};
export function imageUrl(url?:string){return url?.startsWith('/')?BASE+url:url;}

export function imageSource(
    url?: string
): { uri: string; headers?: Record<string, string> } | undefined {

    const uri = imageUrl(url);

    if (!uri) return undefined;

    if (uri.startsWith(BASE + '/') && tokens) {
        return {
            uri,
            headers: {
                Authorization: `Bearer ${tokens.accessToken}`
            }
        };
    }

    return { uri };
}

export const createInvitation=(id:string)=>request<{token:string}>(`/api/v1/events/${encodeURIComponent(id)}/invitations`,"POST");

export async function debugEventImage(eventId: string) {
    const url = `${BASE}/api/v1/events/${eventId}/image`;

    console.log('[IMAGE_DEBUG] Token available:',
        !!tokens?.accessToken);

    if (!tokens?.accessToken) {
        console.log('[IMAGE_DEBUG] No access token');
        return;
    }

    try {
        const response = await fetch(url, {
            method: 'GET',
            headers: {
                Authorization: `Bearer ${tokens.accessToken}`,
                Accept: 'image/*'
            }
        });

        console.log('[IMAGE_DEBUG] Status:', response.status);

        console.log('[IMAGE_DEBUG] Content-Type:',
            response.headers.get('content-type'));

        if (!response.ok) {
            console.log('[IMAGE_DEBUG] Response:',
                await response.text());
        }
    } catch (error) {
        console.log('[IMAGE_DEBUG] Error:', error);
    }
}

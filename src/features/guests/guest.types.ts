import type {Person} from '../../api/client';
export type GuestSectionData = {key:string; title:string; people:Person[]};
export function uniquePeople(people:Person[]):Person[]{return [...new Map(people.filter(p=>p.userId).map(p=>[p.userId,p])).values()];}

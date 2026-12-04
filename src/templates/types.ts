// Future server-driven invitation rendering contract. No purchases or entitlements are implemented.
export type InvitationTemplate={id:string;version:number;name:string;previewUrl:string;access:'FREE'|'PREMIUM';storeProductId?:string};

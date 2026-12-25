export type BridgeContact={id:string;name:string;email:string|null;phone:string|null;role_title:string|null;updated_at:string};
export type BridgeDeal={id:string;name:string;stage:string;value:number;owner_rep:string|null;updated_at:string};
export type BridgeTask={id:string;title:string;status:string;assigned_to:string|null;due_date:string|null;updated_at:string};
export type BridgeEvent={id:string;title:string;starts_at:string;ends_at:string|null;owner:string|null;source_kind:string;created_by:string|null;updated_at:string};
export type BridgeSnapshot={contacts:BridgeContact[];deals:BridgeDeal[];tasks:BridgeTask[];events:BridgeEvent[];leads:{id:string;title:string;kind:string;company:string;owner:string;action:string}[];report:{id:string;title:string;version:number;updated_at:string}|null;refreshedAt:string};
export type BridgeAction=
 | {action:'task_status';id:string;version:string;status:string}
 | {action:'deal_stage';id:string;version:string;stage:string}
 | {action:'contact_create';id:string;name:string;email:string;role:string;phone:string}
 | {action:'event_create';id:string;title:string;startsAt:string;endsAt:string}
 | {action:'event_update';id:string;version:string;title:string;startsAt:string;endsAt:string};

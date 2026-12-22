import {useCallback,useEffect,useRef,useState} from 'react';
import {useServerFn} from '@tanstack/react-start';
import {supabase} from '@/integrations/supabase/client';
import {readCommandBridge,pairCommandBridge,writeCommandBridge,unlinkCommandBridge} from '@/lib/commandBridge.functions';
import type {BridgeAction,BridgeSnapshot,BridgeEvent} from '@/lib/commandBridge.types';
import './command-bridge.css';
const stages=['Discovery','Proposal','Negotiation','Closed Won','Closed Lost'];
const taskStatuses=['open','in_progress','blocked','done'];
const localDate=(s:string)=>{const d=new Date(s);return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16)};
export function CommandBridge({mode}:{mode:'crm'|'calendar'}){
 const read=useServerFn(readCommandBridge),pair=useServerFn(pairCommandBridge),write=useServerFn(writeCommandBridge),unlink=useServerFn(unlinkCommandBridge);
 const [signed,setSigned]=useState<string|null>(null),[expanded,setExpanded]=useState(false),[token,setToken]=useState(''),[connected,setConnected]=useState(false),[snapshot,setSnapshot]=useState<BridgeSnapshot|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[loaded,setLoaded]=useState(false);
 const [contact,setContact]=useState({name:'',email:'',role:'',phone:''});
 const [meeting,setMeeting]=useState({title:'',start:'',end:''});
 const [edit,setEdit]=useState<BridgeEvent|null>(null);
 const requestId=useRef(0), identity=useRef<string|null>(null), eventId=useRef('');
 const refresh=useCallback(async()=>{
  const id=++requestId.current;
  try{const result=await read();if(id!==requestId.current)return;setConnected(result.connected);setSnapshot(result.snapshot);setLoaded(true);setError('');}
  catch(e){if(id!==requestId.current)return;setSnapshot(null);setLoaded(true);setError(e instanceof Error?e.message:'Connection unavailable');}
 },[read]);
 useEffect(()=>{
  let alive=true;
  function update(uid:string|null){
   if(!alive||uid===identity.current)return;
   identity.current=uid;requestId.current++;setSigned(uid);setToken('');setSnapshot(null);setConnected(false);setLoaded(false);setError('');setExpanded(false);setBusy(false);setContact({name:'',email:'',role:'',phone:''});setMeeting({title:'',start:'',end:''});setEdit(null);eventId.current='';
  }
  void supabase.auth.getSession().then(({data})=>update(data.session?.user.id??null));
  const {data}=supabase.auth.onAuthStateChange((_event,session)=>update(session?.user.id??null));
  return()=>{alive=false;requestId.current++;data.subscription.unsubscribe();};
 },[]);
 useEffect(()=>{
  if(!signed)return;
  void refresh();const timer=window.setInterval(()=>void refresh(),30000);
  return()=>window.clearInterval(timer);
 },[signed,refresh]);
 async function run(action:()=>Promise<unknown>){
  const uid=identity.current;setBusy(true);setError('');
  try{await action();if(uid===identity.current)await refresh();}
  catch(e){if(uid===identity.current)setError(e instanceof Error?e.message:'Unable to complete request');}
  finally{if(uid===identity.current)setBusy(false);}
 }
 const change=(data:BridgeAction)=>run(()=>write({data}));
 if(!signed)return null;
 return <section className="command-bridge-panel">
 <header><div><strong>Aetheris Command</strong><small>{connected?'Private shared business workspace':loaded?'Connect your private business workspace':'Checking connection…'}</small></div><button type="button" onClick={()=>setExpanded(v=>!v)}>{expanded?'Hide':'Open'}</button></header>
 {error&&<p role="alert">{error}</p>}
 {expanded&&<>
 {!connected&&<div className="command-bridge-form"><p>In Command, open Aetheris CRM and generate a one-time pairing code. Only this signed-in account will be linked.</p><a href="https://aetheriscommand.lovable.app/command" target="_blank" rel="noreferrer">Open Command</a><form onSubmit={e=>{e.preventDefault();void run(async()=>{await pair({data:{token}});setToken('')})}}><input aria-label="Command pairing code" type="password" value={token} onChange={e=>setToken(e.target.value)} autoComplete="off" required/><button disabled={busy}>Connect</button></form></div>}
 {connected&&<div className="command-bridge-actions"><button type="button" disabled={busy} onClick={()=>void refresh()}>Refresh now</button><button type="button" disabled={busy} onClick={()=>{if(window.confirm('Disconnect this private workspace?'))void run(()=>unlink())}}>Disconnect</button>{snapshot&&<small>Last refreshed {new Date(snapshot.refreshedAt).toLocaleTimeString()}</small>}</div>}
 {snapshot&&mode==='crm'&&<>
 <p>Shared records update every 30 seconds. Your personal CRM and network are not exported.</p>
 <details open><summary>Live leads ({snapshot.leads.length})</summary>{snapshot.leads.map(l=><article key={l.id}><strong>{l.title}</strong><small>{l.kind} · {l.owner}</small><p>{l.action}</p></article>)}</details>
 {snapshot.report&&<p>Latest Golden Report: {snapshot.report.title} · version {snapshot.report.version}</p>}
 <details><summary>Contacts ({snapshot.contacts.length})</summary><form className="command-bridge-form" onSubmit={e=>{e.preventDefault();void run(async()=>{await write({data:{action:'contact_create',id:crypto.randomUUID(),...contact}});setContact({name:'',email:'',role:'',phone:''})})}}>
 {(['name','email','role','phone'] as const).map(k=><input key={k} aria-label={k} placeholder={k} type={k==='email'?'email':'text'} value={contact[k]} required={k==='name'||k==='email'} onChange={e=>setContact(c=>({...c,[k]:e.target.value}))}/>)}
 <button disabled={busy}>Add business contact</button></form>{snapshot.contacts.map(c=><article key={c.id}><strong>{c.name}</strong><small>{[c.role_title,c.email,c.phone].filter(Boolean).join(' · ')}</small></article>)}</details>
 <details open><summary>Deals ({snapshot.deals.length})</summary>{snapshot.deals.map(d=><article key={d.id}><strong>{d.name}</strong><small>{d.owner_rep||'Unassigned'}</small><select aria-label={'Stage for '+d.name} disabled={busy} value={d.stage} onChange={e=>void change({action:'deal_stage',id:d.id,version:d.updated_at,stage:e.target.value})}>{!stages.includes(d.stage)&&<option>{d.stage}</option>}{stages.map(s=><option key={s}>{s}</option>)}</select></article>)}</details>
 <details><summary>Follow-up tasks ({snapshot.tasks.length})</summary>{snapshot.tasks.map(t=><article key={t.id}><strong>{t.title}</strong><small>{[t.assigned_to,t.due_date].filter(Boolean).join(' · ')}</small><select disabled={busy} value={t.status} aria-label={'Status for '+t.title} onChange={e=>void change({action:'task_status',id:t.id,version:t.updated_at,status:e.target.value})}>{taskStatuses.map(s=><option key={s}>{s}</option>)}</select></article>)}</details>
 </>}
 {snapshot&&mode==='calendar'&&<>
 <p>Shared business meetings appear here. Dates display in your device time zone. Meetings managed by external schedulers remain read-only.</p>
 <form className="command-bridge-form" onSubmit={e=>{e.preventDefault();if(!eventId.current)eventId.current=crypto.randomUUID();void run(async()=>{const m={title:meeting.title,startsAt:new Date(meeting.start).toISOString(),endsAt:new Date(meeting.end).toISOString()};await write({data:edit?{action:'event_update',id:edit.id,version:edit.updated_at,...m}:{action:'event_create',id:eventId.current,...m}});setEdit(null);eventId.current='';setMeeting({title:'',start:'',end:''})})}}>
 <input required aria-label="Meeting title" placeholder="Meeting title" value={meeting.title} onChange={e=>setMeeting(m=>({...m,title:e.target.value}))}/><label>Start <input required type="datetime-local" value={meeting.start} onChange={e=>setMeeting(m=>({...m,start:e.target.value}))}/></label><label>End <input required type="datetime-local" value={meeting.end} onChange={e=>setMeeting(m=>({...m,end:e.target.value}))}/></label><button disabled={busy}>{edit?'Save changes':'Add meeting to Command'}</button>{edit&&<button type="button" onClick={()=>{setEdit(null);setMeeting({title:'',start:'',end:''})}}>Cancel edit</button>}</form>
 {snapshot.events.map(e=><article key={e.id}><strong>{e.title}</strong><small>{new Date(e.starts_at).toLocaleString()} · {e.owner||'Unassigned'}</small>{e.created_by==='Ask Intros'&&e.source_kind==='manual'&&e.ends_at&&<button type="button" disabled={busy} onClick={()=>{setEdit(e);setMeeting({title:e.title,start:localDate(e.starts_at),end:localDate(e.ends_at!)})}}>Reschedule</button>}</article>)}
 </>}
 </>}
 </section>
}

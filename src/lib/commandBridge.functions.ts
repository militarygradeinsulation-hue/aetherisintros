import {createServerFn} from '@tanstack/react-start';
import {requireAuthContract} from './auth-gate';
import type {BridgeAction} from './commandBridge.types';
export const readCommandBridge=createServerFn({method:'POST'}).middleware([requireAuthContract]).handler(async({context})=>{
 const {commandSnapshot}=await import('./commandBridge.server');
 return commandSnapshot(context.userId);
});
export const pairCommandBridge=createServerFn({method:'POST'}).middleware([requireAuthContract]).inputValidator((d:{token:string})=>d).handler(async({context,data})=>{
 const {connectCommand}=await import('./commandBridge.server');
 return connectCommand(context.userId, typeof data.token==='string'?data.token.trim():'');
});
export const writeCommandBridge=createServerFn({method:'POST'}).middleware([requireAuthContract]).inputValidator((d:BridgeAction)=>d).handler(async({context,data})=>{
 const {commandWrite}=await import('./commandBridge.server');
 return commandWrite(context.userId,data);
});
export const unlinkCommandBridge=createServerFn({method:'POST'}).middleware([requireAuthContract]).handler(async({context})=>{
 const {disconnectCommand}=await import('./commandBridge.server');
 return disconnectCommand(context.userId);
});

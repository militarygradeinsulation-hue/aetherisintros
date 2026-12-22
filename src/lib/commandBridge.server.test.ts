import {describe,it,expect,vi,beforeEach,afterEach} from 'vitest';
const mocks=vi.hoisted(()=>({getSetting:vi.fn(),encrypt:vi.fn(),decrypt:vi.fn(),from:vi.fn()}));
vi.mock('./app-settings.server',()=>({getSetting:mocks.getSetting}));
vi.mock('./google.server',()=>({encryptToken:mocks.encrypt,decryptToken:mocks.decrypt}));
vi.mock('@/integrations/supabase/client.server',()=>({supabaseAdmin:{from:mocks.from}}));
import {connectCommand,commandSnapshot} from './commandBridge.server';
const account='00000000-0000-4000-8000-000000000001';
describe('Command account boundary',()=>{
 beforeEach(()=>{vi.resetAllMocks();mocks.getSetting.mockResolvedValue('test-server-secret');mocks.encrypt.mockResolvedValue('ciphertext')});
 afterEach(()=>vi.unstubAllGlobals());
 it('rejects malformed tokens without accessing account storage',async()=>{
  const fetcher=vi.fn();vi.stubGlobal('fetch',fetcher);
  await expect(connectCommand(account,'invalid')).rejects.toThrow('pairing code');
  expect(fetcher).not.toHaveBeenCalled();expect(mocks.from).not.toHaveBeenCalled();
 });
 it('saves only encrypted data against the authenticated account after a successful claim',async()=>{
  const fetcher=vi.fn().mockResolvedValue(Response.json({linked:true}));vi.stubGlobal('fetch',fetcher);
  const upsert=vi.fn().mockResolvedValue({error:null});mocks.from.mockReturnValue({upsert});
  const token='a'.repeat(64);await connectCommand(account,token);
  expect(fetcher.mock.calls[0]?.[0]).toBe('https://aetheriscommand.lovable.app/api/ask-intros-bridge');
  expect(fetcher.mock.calls[0]?.[1]?.headers['X-Intros-Account']).toBe(account);
  expect(upsert.mock.calls[0]?.[0]).toMatchObject({key:'ask_intros_command_bridge:'+account,value:'ciphertext'});
  expect(JSON.stringify(upsert.mock.calls)).not.toContain(token);
 });
 it('does not query Command if no link belongs to the account',async()=>{
  const fetcher=vi.fn();vi.stubGlobal('fetch',fetcher);
  const eq=vi.fn().mockReturnValue({maybeSingle:vi.fn().mockResolvedValue({data:null,error:null})});mocks.from.mockReturnValue({select:()=>({eq})});
  expect(await commandSnapshot(account)).toEqual({connected:false,snapshot:null});
  expect(eq).toHaveBeenCalledWith('key','ask_intros_command_bridge:'+account);expect(fetcher).not.toHaveBeenCalled();
 });
});

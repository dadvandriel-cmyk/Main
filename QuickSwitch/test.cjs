const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const crypto = require("node:crypto");
const path = require("node:path");
const source = fs.readFileSync(path.join(__dirname, "index.js"), "utf8");
const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, "manifest.json"), "utf8"));
assert.equal(crypto.createHash("sha256").update(source).digest("hex"), manifest.hash);
const state = [];
let cursor = 0;
const React = { Fragment: "Fragment",
  createElement(type, props, ...children) { return { type, key: props?.key, props: { ...props, children } }; },
  isValidElement(node) { return !!node?.type && !!node?.props; },
  cloneElement(node, props, ...children) { return { ...node, props: { ...node.props, ...props, ...(children.length ? { children } : {}) } }; },
  useMemo(fn) { return fn(); },
  useEffect() {},
  useRef(value) { return { current: value }; },
  useReducer(fn, initialValue) { const [value, set] = React.useState(initialValue); return [value, () => set(fn)]; },
  useState(initialValue) {
    const index = cursor++;
    if (!(index in state)) state[index] = initialValue;
    return [state[index], value => { state[index] = typeof value === "function" ? value(state[index]) : value; }];
  }
};
const ReactNative = Object.fromEntries(["View", "Text", "Pressable", "TextInput", "ScrollView", "Modal"].map(key => [key, key]));
const h = React.createElement;
const timeouts=[];
let page, opened = 0, current = { ACCOUNT: {} }, timer;
const api = {
  get SETTING_RENDERER_CONFIG() { return {...current}; },
  createList: config => config.sections.slice(),
  getRootNavigationRef: () => ({ navigate(name, params) {
    assert.equal(name, "VendettaCustomPage"); page = params;
  } })
};
const original = Object.getOwnPropertyDescriptor(api, "SETTING_RENDERER_CONFIG").get;
const stores = { UserStore: {getCurrentUser: () => ({id:"1",username:"one"})} };
const metro = { common:{React,ReactNative}, findByStoreName:n=>stores[n], findByProps:(...keys)=>keys.every(k=>k in api)?api:null };
api.getCanUseMultiAccountMobile=()=>false;
const patcher = { after(k,obj,fn) {
  const prior=obj[k]; obj[k]=(...args)=>fn(args,prior(...args)); return ()=>{obj[k]=prior;};
}, before(k,obj,fn) {
  const prior=obj[k]; obj[k]=(...args)=>{fn(args); return prior(...args);}; return ()=>{obj[k]=prior;};
}};
const plugin = vm.runInNewContext(source,{vendetta:{metro,patcher},setInterval:(fn,ms)=>{timer=fn;timer.ms=ms;return fn;},clearInterval:()=>timer=null,setTimeout:(fn,ms)=>timeouts.push(fn),clearTimeout:()=>{}});
const sections = [{settings:["AccountSwitcher"]},{settings:["ACCOUNT"]}];
(async () => {
plugin.onLoad();
assert.equal(api.getCanUseMultiAccountMobile(),true);
assert.equal(api.createList({sections})[1].label,"QuickSwitch");
api.createList({sections});
assert.equal(sections.length,3);
assert.equal(api.createList({sections:[{settings:["OTHER"]}]}).length,1);
current.AccountSwitcher={onPress:()=>opened++};
const row=api.SETTING_RENDERER_CONFIG[sections[1].settings[0]];
assert.equal(row.useTitle(),"Account Switcher");
row.onPress();
assert.equal(page.render,plugin.settings);
function buttons(){
  cursor=0;
  const panel=page.render().props.children[0];
  return panel.type({}).props.children.filter(n=>n?.type==="Pressable" && !["Rescan Discord menus","Passkey or MFA help"].includes(n.props.accessibilityLabel));
}
assert.equal(buttons()[0].props.disabled,true);
assert.equal(buttons().length,1);
assert.equal(opened,0);
const nav=api.getRootNavigationRef;
let seen=[];
api.getRootNavigationRef=()=>({getRootState:()=>({routes:[{state:{routeNames:["ADD_ACCOUNT","ACCOUNT_SWITCHER"]}}]}),navigate:(...args)=>seen.push(args)});
await buttons()[1].props.onPress();
await buttons()[2].props.onPress();
assert.deepEqual(seen,[["ADD_ACCOUNT"],["ACCOUNT_SWITCHER"]]);
api.getRootNavigationRef=nav;
current.ACCOUNT_SWITCHER={onPress:()=>opened++};
await buttons()[1].props.onPress();
assert.equal(opened,1);
delete current.ACCOUNT_SWITCHER;
delete current.AccountSwitcher;
assert.equal(buttons().length,1);
api.openAddAccountModal=()=>opened++;
await buttons()[1].props.onPress();
assert.equal(opened,2);
delete api.openAddAccountModal;
let wrongCalls=0, chooser=0, ids=[];
api.switchAccount=()=>wrongCalls++;
api.removeAccount=()=>wrongCalls++;
stores.MultiAccountStore={getValidUsers:()=>[{id:"2",username:"two"}]};
current.AccountSwitcher={onPress:()=>wrongCalls++};
await buttons()[1].props.onPress();
assert.equal(wrongCalls,0);
api.switchAccountById=id=>ids.push(id);
api.openAccountSwitcher=()=>chooser++;
await buttons()[1].props.onPress();
assert.equal(chooser,1);
assert.deepEqual(ids,[]);
delete api.openAccountSwitcher;
await buttons()[1].props.onPress();
assert.deepEqual(ids,["2"]);
api.switchAccountById=async()=>({success:false});
await buttons()[1].props.onPress();
assert.match(state[1],/Discord could not/);
api.switchAccountById=async()=>{throw Error("private")};
await buttons()[1].props.onPress();
assert.match(state[1],/Discord could not/);
assert.equal(wrongCalls,0);
let signIns=0;
api.openAddAccountModal=(...args)=>{assert.equal(args.length,0);signIns++;};
api.switchAccountById=async()=>({mfa:true,success:false});
await buttons()[1].props.onPress();
assert.equal(state[5],"MFA");
assert.equal(signIns,0);
await buttons().find(b=>b.props.accessibilityLabel==="Sign in through Discord").props.onPress();
assert.equal(signIns,1);
assert.equal(state[5],"");
api.switchAccountById=async()=>{throw {body:{code:60003,message:"private"}};};
await buttons()[1].props.onPress();
assert.equal(state[5],"MFA");
assert.ok(!JSON.stringify(state).includes("private"));
api.switchAccountById=async()=>({error:{code:50178}});
await buttons()[1].props.onPress();
assert.equal(state[5],"Account verification");
api.switchAccountById=async()=>{throw Error("RP ID mismatch private")};
await buttons()[1].props.onPress();
assert.equal(state[5],"Passkey");
assert.ok(!JSON.stringify(state).includes("private"));
assert.equal(signIns,1);
assert.ok(!buttons().some(b=>b.props.accessibilityLabel==="Sign in through Discord"));
delete api.openAddAccountModal;
const openedSheets=[], closedSheets=[];
api.openLazy=async (promise,key,props)=>openedSheets.push([(await promise).default,key,Object.keys(props).length]);
api.hideActionSheet=key=>closedSheets.push(key);
const sheet=()=>null;
metro.modules={1:{isInitialized:true,__filePath:"modules/account/RemoveAccountSheet.tsx", publicModule:{exports:{default:sheet}}}};
assert.equal(buttons().length,2);
metro.modules[2]={isInitialized:true,__filePath:"modules/account/AccountSwitcherActionSheet.native.tsx",publicModule:{exports:{default:sheet}}};
await buttons()[2].props.onPress();
assert.deepEqual(openedSheets,[[sheet,"QuickSwitch-choose",0]]);
metro.modules=new Map([[3,{isInitialized:true,__filePath:"modules/account/menus.tsx",publicModule:{exports:{AddAccountSheet:sheet}}}]]);
await buttons()[2].props.onPress();
assert.deepEqual(openedSheets[1],[sheet,"QuickSwitch-add",0]);
plugin.onUnload();
assert.deepEqual(closedSheets,["QuickSwitch-choose","QuickSwitch-add"]);
assert.equal(api.getCanUseMultiAccountMobile(),false);
assert.equal(sections.length,2);
assert.equal(Object.getOwnPropertyDescriptor(api,"SETTING_RENDERER_CONFIG").get,original);
const create=api.createList; delete api.createList;
plugin.onLoad(); api.createList=create; timer();
assert.equal(api.createList({sections}).length,3);
plugin.onUnload();
// Retries slow down after a minute instead of running every 3 s forever.
delete api.createList; plugin.onLoad();
assert.equal(timer.ms,3000);
for(let i=0;i<20;i++) timer();
assert.equal(timer.ms,15000);
api.createList=create; timer();
assert.equal(timer,null);
plugin.onUnload();
// Busy state, success notice and a call that never settles.
plugin.onLoad();
api.createList({sections});
api.SETTING_RENDERER_CONFIG[sections[1].settings[0]].onPress();
delete current.AccountSwitcher;
api.openLazy=undefined;
let resolveSwitch;
api.switchAccountById=()=>new Promise(r=>resolveSwitch=r);
timeouts.length=0;
const slow=buttons()[1].props.onPress();
await null;
assert.equal(state[2],true);
assert.ok(buttons().every(b=>b.props.disabled));
resolveSwitch(true); await slow;
assert.equal(state[2],false);
assert.equal(state[3],"Switch requested.");
api.switchAccountById=()=>new Promise(()=>{});
const stuck=buttons()[1].props.onPress();
await null;
timeouts.at(-1)(); await stuck;
assert.equal(state[1],"Discord did not respond. Try again.");
assert.equal(state[2],false);
let calls=0; api.switchAccountById=()=>{calls++;};
await buttons()[1].props.onPress();
assert.equal(calls,1);
plugin.onUnload();
// Endcord copies the renderer config into its own getter after QuickSwitch registers.
plugin.onLoad();
api.createList({sections});
const snapshot=api.SETTING_RENDERER_CONFIG;
Object.defineProperty(api,"SETTING_RENDERER_CONFIG",{configurable:true,enumerable:true,get:()=>({...snapshot}),set(){}});
plugin.onUnload();
assert.equal(sections.length,2);
api.switchAccountById=undefined; delete api.openAccountSwitcher;
plugin.onLoad();
current.ACCOUNT_SWITCHER={onPress:()=>opened++};
Object.defineProperty(api,"SETTING_RENDERER_CONFIG",{configurable:true,enumerable:true,get:()=>({...snapshot,ACCOUNT_SWITCHER:current.ACCOUNT_SWITCHER}),set(){}});
api.createList({sections});
const before=opened;
await buttons().find(b=>b.props.accessibilityLabel==="Open Discord account switcher").props.onPress();
assert.equal(opened,before+1);
plugin.onUnload();
// Three enable and disable cycles leave one row while on and none when off.
for(let i=0;i<3;i++){
  plugin.onLoad(); api.createList({sections}); api.createList({sections});
  assert.equal(sections.filter(s=>s.label==="QuickSwitch").length,1);
  plugin.onUnload();
  assert.equal(sections.length,2);
}
console.log("Passed manifest, settings order, deduplication, navigation, registered screens, no third-party login, native add, lazy loading, unload, busy state, timeout, retry backoff, Endcord config copy and three reload cycles");

})().catch(err=>{console.error(err);process.exitCode=1;});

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
const plugin = vm.runInNewContext(source,{vendetta:{metro,patcher},setInterval:fn=>timer=fn,clearInterval:()=>timer=null});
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
assert.equal(state[3],"MFA");
assert.equal(signIns,0);
await buttons().find(b=>b.props.accessibilityLabel==="Sign in through Discord").props.onPress();
assert.equal(signIns,1);
assert.equal(state[3],"");
api.switchAccountById=async()=>{throw {body:{code:60003,message:"private"}};};
await buttons()[1].props.onPress();
assert.equal(state[3],"MFA");
assert.ok(!JSON.stringify(state).includes("private"));
api.switchAccountById=async()=>({error:{code:50178}});
await buttons()[1].props.onPress();
assert.equal(state[3],"Account verification");
api.switchAccountById=async()=>{throw Error("RP ID mismatch private")};
await buttons()[1].props.onPress();
assert.equal(state[3],"Passkey");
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
console.log("Passed manifest, settings order, deduplication, navigation, registered screens, no third-party login, native add, lazy loading and unload");

})().catch(err=>{console.error(err);process.exitCode=1;});

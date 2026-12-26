const assert=require("node:assert/strict"),vm=require("node:vm"),fs=require("node:fs");
const code=fs.readFileSync(__dirname+"/index.js","utf8");
assert.equal(require("node:crypto").createHash("sha256").update(code).digest("hex"),require("./manifest.json").hash);
const h=(type,p,...children)=>({type,props:{...p,children:children.length===1?children[0]:children}});
const React={createElement:h,isValidElement:e=>!!e?.type,cloneElement:(e,p)=>({...e,props:{...e.props,...p}}),
 useState:x=>[x,()=>{}],useRef:current=>({current}),useReducer:()=>[0,()=>{}],useEffect:()=>{}};
const Animated={View:"Animated",Value:class{interpolate(x){return x}}};
const ScrollView=class ScrollView{};
const ReactNative={ScrollView,Animated,StyleSheet:{flatten:s=>s},Switch:"Switch",View:"View",Text:"Text",Pressable:"Pressable"};
const mods=new Map();
function add(name,fn){const exports={default:fn};mods.set(name,{__filePath:"modules/test/"+name+".tsx",publicModule:{exports},isInitialized:true});return exports;}
let calls=0,timer,scan;
const nav=add("BottomTabBar",()=>h("View",{style:{position:"absolute",bottom:0}}));
const original=nav.default;
const list=add("ChannelList",()=>h(ScrollView,{onScroll:()=>calls++}));
const toasts={open:(key,item)=>item},storage={};
const patcher={};
for(const m of ["before","after"])patcher[m]=(k,obj,cb)=>{
 const old=obj[k];obj[k]=function(...args){if(m==="before")cb.call(this,args);const value=old.apply(this,args);return m==="after"?cb(args,value):value;};return ()=>obj[k]=old;
};
const plugin=vm.runInNewContext(code,{vendetta:{metro:{modules:mods,common:{toasts,React,ReactNative}},plugin:{storage},patcher},
 setTimeout:(f,ms)=>{assert.equal(ms,1100);return timer=f},clearTimeout:()=>timer=null,setInterval:f=>scan=f,clearInterval:()=>scan=null});
plugin.onLoad();plugin.onLoad();
const bar=nav.default(),draw=()=>bar.type(bar.props),scroll=list.default().props.onScroll;
const send=y=>scroll({nativeEvent:{contentOffset:{y}}});
assert.equal(draw().props.style.bottom,0);
send(0);send(35);assert.equal(draw().props.pointerEvents,"none");
send(12);assert.equal(draw().props.pointerEvents,"box-none");
send(70);timer();assert.equal(draw().props.pointerEvents,"box-none");assert.equal(calls,4);
const tap=()=>1;
const notice=add("InAppNotificationBanner",()=>h("View",{onPress:tap},"Existing preview"));
scan();
const n=notice.default(),card=n.type(n.props).props.children;
assert.equal(card.props.onPress,tap);assert.equal(card.props.children,"Existing preview");
const toast=Object.freeze({text:"Saved"});
assert.equal(typeof toasts.open("1",toast).icon,"function");
const icon={text:"Done",icon:tap};assert.equal(toasts.open("2",icon),icon);
const opts=[],swatches={};
function walk(x){if(Array.isArray(x))return x.forEach(walk);if(!x?.props)return;if(x.props.accessibilityState)swatches[x.props.accessibilityLabel]=x.props;if(x.type==="Switch")opts.push(x);walk(x.props.children);}
walk(plugin.settings());assert.equal(opts.length,3);
assert.equal(swatches.Grey.accessibilityState.selected,true);
assert.equal(card.props.style[1].borderLeftColor,"#b8b8b8");
swatches.Mint.onPress();assert.equal(storage.accent,0);
assert.equal(n.type(n.props).props.children.props.style[1].borderLeftColor,"#87ecce");
swatches.Grey.onPress();assert.equal(storage.accent,4);
opts[0].props.onValueChange(false);assert.equal(draw().type,"View");
opts[1].props.onValueChange(false);assert.equal(n.type(n.props).type,"View");assert.equal(toasts.open("3",toast),toast);
plugin.onUnload();assert.equal(nav.default,original);assert.equal(scan,null);assert.equal(timer,null);
console.log("Passed manifest, scroll direction, restore, late banners, press handlers, original previews, toggles, toasts and cleanup.");

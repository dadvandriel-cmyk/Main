(() => {
  "use strict";
  const { metro, patcher, plugin } = vendetta;
  const { React: R, ReactNative: RN } = metro.common;
  const { View, Text, Switch, ScrollView, Pressable } = RN;
  const h = R.createElement, prefs = plugin.storage;
  const options = [
    ["dots", "Simple status dots", "Keep each status color and remove device shapes."],
    ["orbs", "Hide Orbs", "Balance cards and shortcuts"],
    ["quests", "Hide Quests", "Quest cards, banners and shortcuts"],
    ["shop", "Hide Shop", "Profile and navigation shortcuts"],
    ["nitro", "Hide Nitro promotions", "Ads and Get Nitro shortcuts"],
    ["gift", "Hide Gift", "Gift button beside the message box"],
    ["apps", "Hide Apps", "Apps shortcut beside the message box", false]
  ];
  const on = key => prefs[key] ?? (key !== "apps");
  const colors = { online: "#23a55a", idle: "#f0b232", dnd: "#f23f43", offline: "#80848e", invisible: "#80848e", streaming: "#9147ff" };
  const clean = x => typeof x === "string" ? x.toLowerCase().replace(/[^a-z0-9]/g, "") : "";
  const names = new Map();
  for (const [k,v] of Object.entries({
    orbs:["orbs","orbbalance","orbsbalance","orbswallet","orbshop","discordorbs"],
    quests:["quest","quests","questhome","questbar","questsbar","questshome","questsentrypoint"],
    shop:["shop","collectiblesshop","shopentrypoint","shopstore"],
    nitro:["nitro","getnitro","nitrohome","nitroentrypoint","nitroupsell","premiumupsell"],
    gift:["chatinputactionbuttongift","gift","sendagift"],
    apps:["chatinputactionbuttonapps","apps"]
  })) for (const name of v) names.set(clean(name),k);
  function category(name) {
    const n=clean(name);
    if (/billing|subscription|manage|cancel|receipt|payment|redeem|purchase|security|privacy|giftinventory/.test(n)) return;
    if (/upsell/.test(n) && /premium|nitro|userprofile|emoji|sticker/.test(n)) return "nitro";
    const core=n.replace(/^(userprofile|profile|settings|navigation|bottomtab|youtab)/,"")
      .replace(/(actionbutton|tabbutton|button|shortcut|icon|card|banner|tile|tab|row|pill|entrypoint)(v2)?$/,"");
    return names.get(n) || names.get(core);
  }
  const typeName = t => t?.displayName || t?.name || t?.type?.name || "";
  const identities = new Map();
  function shouldHide(node, chat) {
    if (!R.isValidElement(node)) return false;
    const p=node.props || {};
    const values=[typeName(node.type),node.key,p.testID,p.accessibilityLabel,p.label,p.title,p.route?.name];
    if (values.some(v=>/billing|subscription|manage|cancel|payment|privacy|security/i.test(typeof v==="string"?v:""))) return false;
    let key=identities.get(node.type);
    if (!key) for (const v of values) {
      key=category(v);
      if (key) break;
      if (typeof v==="string" && /^[\d., ]+orbs$/i.test(v)) { key="orbs"; break; }
    }
    return !!key && chat === (key==="gift" || key==="apps") && on(key);
  }
  function filter(node,chat,depth=0) {
    if (depth>9 || node==null) return node;
    if (Array.isArray(node)) {
      let changed=false;
      const next=[];
      for (const x of node) {
        if (shouldHide(x,chat)) { changed=true; continue; }
        const y=filter(x,chat,depth+1);
        changed = changed || y!==x; next.push(y);
      }
      return changed ? next : node;
    }
    if (!R.isValidElement(node)) return node;
    if (shouldHide(node,chat)) return h(R.Fragment,null);
    const child=node.props.children, next=filter(child,chat,depth+1);
    return child===next ? node : R.cloneElement(node,{children:next});
  }
  const dotType=/^(?:User|Avatar|Presence|Member|UserAvatar)?(?:Status|Presence)(?:Indicator|Dot|Badge|Icon)$/i;
  const avatarType=/^(?:User|GuildMember|Member|Animated)?Avatar(?:WithStatus)?$/i;
  const containerType=/(?:UserProfile|ProfileTab|YouTab|AccountTab|ProfileAction|ProfileBottom|ProfileQuick|ProfileShortcut|ProfileNavigation|BottomTabBar|UserSettingsOverview|UserProfileTab)/i;
  function classify(name) {
    if (dotType.test(name) || /^(?:Mobile|Desktop|Console|Online|UserPresence)Status(?:Indicator|Icon|Dot)$/i.test(name)) return "dot";
    if (avatarType.test(name)) return "avatar";
    if (name==="ChatInputActions") return "chat";
    if (/^ChatInputActionButton(Gift|Apps)$/.test(name)) return category(name);
    if (/Upsell|(?:Quest|Shop|Orbs?|Nitro).*(?:Card|Row|Bar|Banner|Shortcut|EntryPoint|Button|Tile|Pill|Balance)$/i.test(name)) {
      const k=category(name); if (k) return k;
    }
    if (containerType.test(name) && !/edit|customization|privacy|security|billing|subscription|payment|message/i.test(name)) return "panel";
  }
  let live=false, timer, patched=new WeakMap();
  const undo=[], hits=new Set();
  function hook(obj,key,kind) {
    if (!obj || typeof obj[key]!=="function" || obj[key].prototype?.render) return;
    if (patched.get(obj)?.has(key)) return;
    const patch=(method,fn)=>{
      const off=patcher[method](key,obj,fn);
      if (typeof off==="function") undo.push(off);
    };
    if (kind==="avatar" || kind==="dot") {
      patch("before",args=>{
        const p=args[0];
        if (!live || !on("dots") || !p) return;
        const next={};
        for (const k of ["isMobile","isMobileOnline","mobile","showMobileIndicator","showPlatformIndicator","isDesktop","isConsole"])
          if (p[k]===true) next[k]=false;
        if (Object.keys(next).length) {args[0]={...p,...next}; hits.add("dots");}
      });
    }
    if (kind!=="avatar") patch("after",([props],root)=>{
      if (!live || !root) return root;
      try {
        if (kind==="dot") {
          const status=props?.status ?? props?.presence?.status;
          if (!on("dots") || !Object.prototype.hasOwnProperty.call(colors,status) || props?.showStatus===false) return root;
          const style=RN.StyleSheet?.flatten?.(props?.style) || props?.style;
          const w=props?.size ?? style?.width ?? props?.width;
          const size=typeof w==="number" && w>=5 && w<=24 ? w : 10;
          hits.add("dots");
          return h(View,{accessible:true,accessibilityLabel:props.accessibilityLabel || status,
            pointerEvents:"none",style:[props.style,{width:size,height:size,borderRadius:size/2,backgroundColor:colors[status]}]});
        }
        if (kind==="panel" || kind==="chat") {
          const next=filter(root,kind==="chat");
          if (next!==root) hits.add(kind);
          return next;
        }
        if (on(kind)) { hits.add(kind); return h(R.Fragment,null); }
      } catch {}
      return root;
    });
    if (!patched.has(obj)) patched.set(obj,new Set());
    patched.get(obj).add(key);
  }
  function attach(mod,key,name) {
    const kind=classify(name);
    if (!kind || !mod?.[key]) return;
    if (["apps","gift","nitro","orbs","quests","shop"].includes(kind)) identities.set(mod[key],kind);
    let obj=mod,prop=key;
    for (let i=0;i<2 && typeof obj[prop]==="object" && obj[prop];i++) {
      obj=obj[prop]; prop=obj.render?"render":"type";
    }
    hook(obj,prop,kind);
  }
  const seen=new WeakSet();
  function scan(force=false) {
    if (!live) return;
    const mods=metro.modules;
    if (mods) for (const m of typeof mods.values==="function"?mods.values():Object.values(mods)) {
      try {
        if (!m?.isInitialized || m.hasError || (!force && seen.has(m))) continue;
        const path=m.__filePath;
        if (!path) continue;
        seen.add(m);
        if (!/profile|avatar|status|presence|upsell|quest|orbs|action_buttons|account_tab|you_tab|bottombar|bottomtab|shop|nitro/i.test(path)) continue;
        const exp=m.publicModule?.exports;
        if (!exp) continue;
        const file=path.split("/").pop().replace(/(?:\.native)?\.[jt]sx?$/,"");
        attach(exp,"default",file);
        for (const k of Object.keys(exp)) if (/^[A-Z]/.test(k)) attach(exp,k,k);
      } catch {}
    }
    if (force) for (const name of ["Avatar","UserAvatar","StatusIndicator","UserStatusIndicator","StatusDot","PresenceIndicator","ChatInputActions","UserProfileTab","UserProfileScreen","YouTab"]) {
      try {attach(metro.findByName?.(name,false),"default",name);} catch {}
    }
  }
  function settingsLinks() {
    try {
      const lists=metro.findByProps?.("createList");
      if (!lists?.createList) return;
      const shortcuts={GET_NITRO:"nitro",NITRO_UPSELL:"nitro",SHOP:"shop",COLLECTIBLES_SHOP:"shop",QUESTS:"quests",ORBS:"orbs"};
      const off=patcher.before("createList",lists,args=>{
        const cfg=args[0];
        if (!live || !Array.isArray(cfg?.sections) || !cfg.sections.some(s=>Array.isArray(s?.settings) && s.settings.includes("ACCOUNT"))) return;
        let changed=false;
        const sections=[];
        for (const section of cfg.sections) {
          const keys=section?.settings;
          if (!Array.isArray(keys)) {sections.push(section);continue;}
          const keep=keys.filter(k=>typeof k!=="string" || !Object.prototype.hasOwnProperty.call(shortcuts,k) || !on(shortcuts[k]));
          if (keys.length===keep.length) sections.push(section);
          else { changed=true; if (keep.length) sections.push({...section,settings:keep}); }
        }
        if (changed) {args[0]={...cfg,sections}; hits.add("settings");}
      });
      if(typeof off==="function") undo.push(off);
    } catch {}
  }
  function Settings() {
    const [,update]=R.useReducer(n=>n+1,0);
    const txt=(s,style)=>h(Text,{style:{color:"#f5f6fb",fontSize:16,...style}},s);
    const muted={color:"#a6adbb",fontSize:13,lineHeight:19};
    function group(title,items) {
      return h(View,{style:{marginBottom:20}},
        txt(title,{...muted,marginBottom:8,fontWeight:"700"}),
        h(View,{style:{backgroundColor:"#20232c",borderRadius:18,paddingHorizontal:16}},
        ...items.map(([k,label,desc],i)=>h(View,{key:k,style:{paddingVertical:14,flexDirection:"row",alignItems:"center",borderTopColor:"#323641",borderTopWidth:i?1:0}},
          h(View,{style:{flex:1,paddingRight:12}},txt(label,{fontWeight:"600"}),txt(desc,{...muted,marginTop:3})),
          h(Switch,{value:on(k),accessibilityLabel:label,trackColor:{false:"#505666",true:"#319978"},onValueChange:v=>{prefs[k]=v;update();}})))));
    }
    return h(ScrollView,{style:{backgroundColor:"#13151b"},contentContainerStyle:{padding:18,paddingBottom:48}},
      h(View,{style:{flexDirection:"row",alignItems:"center",marginBottom:8}},txt("CleanCord",{fontSize:25,fontWeight:"800",flex:1}),
        ...["online","idle","dnd","offline"].map(k=>h(View,{key:k,style:{marginLeft:7,width:11,height:11,borderRadius:6,backgroundColor:colors[k]}}))),
      txt("Reopen the affected screen after changing a setting.",{...muted,marginBottom:22}),
      group("PRESENCE",options.slice(0,1)), group("PROFILE & SHORTCUTS",options.slice(1,5)),group("CHAT",options.slice(5)),
      h(Pressable,{accessibilityRole:"button",onPress:()=>{scan(true);update();},style:{alignItems:"center",padding:14,backgroundColor:"#273d39",borderRadius:14}},
        txt("Rescan loaded screens",{fontWeight:"600",color:"#91ebcd"})),
      txt("CleanCord 1.0  •  "+undo.length+" hooks  •  Changes seen: "+([...hits].join(", ")||"none yet"),{...muted,marginTop:12}));
  }
  return {
    settings:Settings,
    onLoad() {
      if (live) return;
      live=true; settingsLinks(); scan(true);
      timer=setInterval(()=>scan(false),6000);
    },
    onUnload() {
      live=false;
      clearInterval(timer);
      while(undo.length) {try {undo.pop()();} catch {}}
      identities.clear(); hits.clear(); patched=new WeakMap();
    }
  };
})()

(() => {
  "use strict";
  const {metro,patcher,plugin}=vendetta;
  const {React:R,ReactNative:N,toasts}=metro.common;
  const {View,Text,Animated,ScrollView,Switch,Pressable}=N;
  const h=R.createElement, prefs=plugin.storage;
  const enabled=k=>prefs[k]!==false;
  const accents=["#87ecce","#b6a2ff","#8dcbff","#ffadbc","#b8b8b8"];
  function hex(value){
    const digits=String(value??"").trim().replace(/^#/,"");
    return /^[a-f0-9]{6}$/i.test(digits)?"#"+digits.toLowerCase():null;
  }
  let themes,resolver;
  function colorString(s){
    if(typeof s!=="string")return null;
    const c=hex(s);
    if(c)return c;
    if(/^#[a-f\d]{3}$/i.test(s))return "#"+s.slice(1).split("").map(a=>a+a).join("");
    const m=/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*1(?:\.0+)?)?\s*\)$/i.exec(s);
    return m?"#"+m.slice(1).map(n=>Math.min(255,+n).toString(16).padStart(2,"0")).join(""):null;
  }
  function lum(c){
    const l=c.slice(1).match(/../g).map(x=>parseInt(x,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
    return l[0]*.2126+l[1]*.7152+l[2]*.0722;
  }
  function contrast(a,b){const x=lum(a),y=lum(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);}
  function ink(bg,color,min=4.5){
    if(contrast(bg,color)>=min)return color;
    return lum(bg)>.179?"#000000":"#ffffff";
  }
  function palette(){
    const theme=themes?.theme || N.Appearance?.getColorScheme?.() || "dark";
    const light=/light|day/i.test(String(theme));
    function read(fallback,...tokens){
      for(const token of tokens)try{
        const sym=vendetta.ui?.semanticColors?.[token];
        if(sym==null)continue;
        const c=colorString(sym)||colorString(resolver?.resolveSemanticColor?.(theme,sym));
        if(c)return c;
      }catch{}
      return fallback;
    }
    const base=read(light?"#eff1f5":"#101218","BACKGROUND_BASE_LOWEST","BACKGROUND_PRIMARY","BG_BASE_PRIMARY");
    const surface=read(light?"#ffffff":"#1d202a","BACKGROUND_SURFACE_HIGH","BACKGROUND_FLOATING","BG_SURFACE_RAISED","BACKGROUND_SECONDARY");
    const primary=read(light?"#14171f":"#f3f5fc","TEXT_DEFAULT","TEXT_NORMAL","HEADER_PRIMARY");
    const muted=read(light?"#515565":"#a6adbc","TEXT_MUTED","TEXT_SUBTLE","HEADER_SECONDARY");
    const edge=read(light?"#d0d4dc":"#393f4e","BORDER_NORMAL","BORDER_SUBTLE");
    const auto=read(accents[4],"BRAND_500","TEXT_BRAND","CONTROL_BRAND_FOREGROUND","TEXT_LINK");
    const background=hex(prefs.background)||surface;
    const foreground=hex(prefs.foreground)||primary;
    const highlight=hex(prefs.customColor)||accents[prefs.accent]||auto;
    return {base,surface,primary:ink(surface,primary),muted:ink(surface,muted),edge,auto,background,
      foreground,content:ink(background,foreground),highlight,theme};
  }
  const accent=()=>palette().highlight;
  function tint(node,color,depth=0){
    if(depth>7)return node;
    if(Array.isArray(node))return node.map(x=>tint(x,color,depth+1));
    if(!R.isValidElement(node))return node;
    const p=node.props,change={};
    const name=node.type?.displayName||node.type?.name||"";
    if((node.type===Text||/^(?:Text|TextNormal|Heading|Title|BodyText|AnimatedText)$/.test(name))&&typeof p.style!=="function")
      change.style=[p.style,{color}];
    if(p.children!=null&&typeof p.children!=="function"){
      const next=tint(p.children,color,depth+1);
      if(next!==p.children)change.children=next;
    }
    return Object.keys(change).length?R.cloneElement(node,change):node;
  }

  function rgb([hue,s,v]){
    const x=(hue%360)/60,k=Math.floor(x),f=x-k;
    const a=v*(1-s),b=v*(1-s*f),c=v*(1-s*(1-f));
    const channels=[[v,c,a],[b,v,a],[a,v,c],[a,b,v],[c,a,v],[v,a,b]][k];
    return "#"+channels.map(n=>Math.round(n*255).toString(16).padStart(2,"0")).join("");
  }
  function hsv(color){
    const [r,g,b]=color.slice(1).match(/../g).map(v=>parseInt(v,16)/255);
    const v=Math.max(r,g,b),d=v-Math.min(r,g,b);
    const hue=!d?0:v===r?(g-b)/d:v===g?(b-r)/d+2:(r-g)/d+4;
    return [(hue*60+360)%360,v?d/v:0,v];
  }
  function Rail({index,values,change}){
    const width=R.useRef(0);
    const name=["Hue","Saturation","Brightness"][index],max=index===0?360:1;
    const ratio=values[index]/max;
    const set=x=>{
      const next=values.slice();
      next[index]=Math.min(1,Math.max(0,x))*max;
      change(next);
    };
    const drag=e=>{if(width.current>0&&Number.isFinite(e.nativeEvent.locationX))set(e.nativeEvent.locationX/width.current);};
    const amount=index===0?Math.round(values[0])+"°":Math.round(ratio*100)+"%";
    return h(View,{style:{marginTop:8}},
      h(View,{style:{flexDirection:"row",justifyContent:"space-between"}},
        h(Text,{style:{color:palette().primary,fontSize:13}},name),
        h(Text,{style:{color:palette().primary,fontSize:13}},amount)),
      h(View,{accessible:true,accessibilityRole:"adjustable",accessibilityLabel:name,
        accessibilityValue:{min:0,max:100,now:Math.round(ratio*100),text:amount},
        accessibilityActions:[{name:"increment"},{name:"decrement"}],
        onAccessibilityAction:e=>set(ratio+(e.nativeEvent.actionName==="increment" ? 0.01 : -0.01)),
        style:{height:40,justifyContent:"center"},onLayout:e=>{width.current=e.nativeEvent.layout.width;},
        onStartShouldSetResponder:()=>true,onResponderTerminationRequest:()=>false,
        onResponderGrant:drag,onResponderMove:drag,
        },
        h(View,{pointerEvents:"none",style:{height:18,flexDirection:"row",borderRadius:9,overflow:"hidden"}},
          ...Array.from({length:60},(_,i)=>{
            const x=i/59;
            const color=rgb(index===0?[360*x,1,1]:index===1?[values[0],x,1]:[values[0],values[1],x]);
            return h(View,{key:i,style:{flex:1,backgroundColor:color}});
          })),
        h(View,{pointerEvents:"none",style:{position:"absolute",left:ratio*100+"%",marginLeft:-12,width:24,height:24,
          borderWidth:3,borderColor:"#fff",borderRadius:12,backgroundColor:rgb(values),elevation:3}})));
  }

  const undo=[],listeners=new Set(),hits=new Set();
  let active=false,hidden=false,restore,scanTimer,patched=new WeakMap(),seen=new WeakSet();
  const notify=()=>{for(const fn of listeners)fn();};
  function show(){
    clearTimeout(restore);
    if(hidden){hidden=false;notify();}
  }
  function scroll(dy,y) {
    if(!active || !enabled("auto") || !Number.isFinite(dy))return;
    if(y<=2 || dy<=-3) return show();
    if(dy<3)return;
    hits.add("scroll");
    clearTimeout(restore);
    restore=setTimeout(show,1100);
    if(!hidden){hidden=true;notify();}
  }
  const positions=new WeakMap();
  function track(source,event){
    const e=event?.nativeEvent, y=e?.contentOffset?.y;
    if(!Number.isFinite(y)||!source||typeof source!=="object")return;
    if(e.layoutMeasurement?.height && e.layoutMeasurement.height<160)return;
    const prev=positions.get(source);
    positions.set(source,y);
    if(prev!==undefined)scroll(y-prev,y);
    else if(y<=2)show();
  }
  function subscribe(){
    const [,update]=R.useReducer(n=>n+1,0);
    R.useEffect(()=>{listeners.add(update);return ()=>listeners.delete(update);},[]);
  }
  function layout(child){
    try{
      const style=N.StyleSheet?.flatten?.(child.props.style);
      if(style?.position==="absolute"){
        const {top,right,bottom,left,zIndex,elevation,width,height}=style;
        return {position:"absolute",top,right,bottom,left,zIndex,elevation,width,height};
      }
    }catch{}
    return {};
  }
  function inside(child,outer){
    if(!outer.position)return child;
    return R.cloneElement(child,{style:[child.props.style,{position:"relative",left:0,top:0,right:undefined,bottom:undefined,width:"100%"}]});
  }
  function Bar({child}){
    subscribe();
    const [height,setHeight]=R.useState(100);
    const progress=R.useRef(new Animated.Value(0)).current;
    const hide=active&&hidden&&enabled("auto");
    R.useEffect(()=>{
      const anim=Animated.timing(progress,{toValue:hide?1:0,duration:enabled("motion")?185:0,useNativeDriver:true});
      anim.start();return ()=>anim.stop();
    },[hide,enabled("motion")]);
    if(!active||!enabled("auto"))return child;
    const outer=layout(child);
    return h(Animated.View,{pointerEvents:hide?"none":"box-none",onLayout:e=>{
      const v=e.nativeEvent.layout.height;if(v>0&&v<180)setHeight(v);
    },style:{...outer,opacity:progress.interpolate({inputRange:[0,1],outputRange:[1,0]}),
      transform:[{translateY:progress.interpolate({inputRange:[0,1],outputRange:[0,height+10]})}]}},inside(child,outer));
  }
  function Pulse(){
    return h(View,{style:{height:20,width:20,alignItems:"center",justifyContent:"center",backgroundColor:palette().edge,borderRadius:10}},
      h(View,{style:{height:9,width:9,borderRadius:5,backgroundColor:accent()}}));
  }
  function pill(p){
    const border=prefs.border||"stripe";
    return {backgroundColor:p.background,borderRadius:({pill:26,soft:14,flat:4})[prefs.shape]??26,
      borderWidth:border==="none"?0:border==="outline"?2:1,borderColor:border==="outline"?p.highlight:p.edge,
      borderLeftWidth:border==="stripe"?4:border==="outline"?2:0,borderLeftColor:p.highlight,overflow:"hidden"};
  }
  function Notice({child,preview}){
    subscribe();
    const enter=R.useRef(new Animated.Value(0)).current;
    R.useEffect(()=>{
      const anim=Animated.timing(enter,{toValue:1,duration:enabled("motion")?230:0,useNativeDriver:true});
      anim.start();return ()=>anim.stop();
    },[]);
    if(!active||!enabled("notices"))return child;
    const p=palette();
    const original=child.props.style;
    const style=typeof original==="function"?state=>[original(state),pill(p)]:[original,pill(p)];
    const card=R.cloneElement(tint(child,p.content),{style});
    if(!enabled("motion"))return card;
    const outer=layout(child);
    return h(Animated.View,{pointerEvents:"box-none",style:{...outer,opacity:enter,transform:[{translateY:enter.interpolate({inputRange:[0,1],outputRange:[-12,0]})}]}},inside(card,outer));
  }
  function listenScroll(){
    const proto=ScrollView?.prototype;
    for(const k of ["_handleScroll","handleScroll"]){
      if(typeof proto?.[k]!=="function")continue;
      undo.push(patcher.before(k,proto,function(args){try{track(this,args[0]);}catch{}}));break;
    }
  }
  // Patch only visible, vertical lists in Discord's navigation and chat screens.
  function watchTree(root,depth=0){
    if(depth>7)return root;
    if(Array.isArray(root)){
      const out=root.map(x=>watchTree(x,depth+1));
      return out.some((v,i)=>v!==root[i])?out:root;
    }
    if(!R.isValidElement(root))return root;
    const p=root.props, name=root.type?.displayName||root.type?.name||"";
    if(!p.horizontal && (root.type===ScrollView || /^(?:Animated)?(?:FlatList|FlashList|SectionList|ScrollView|RecyclerListView|MessageList|ChannelList|PrivateChannelList)$/.test(name))){
      const orig=p.onScroll;
      if(orig!=null && typeof orig!=="function")return root;
      let last;
      return R.cloneElement(root,{scrollEventThrottle:p.scrollEventThrottle??32,onScroll:function(e,...args){
        try {
          const y=e?.nativeEvent?.contentOffset?.y;
          if(Number.isFinite(y)){
            if(last!==undefined)scroll(y-last,y);
            last=y;
          }
        }catch{}
        return orig?.call(this,e,...args);
      }});
    }
    const next=watchTree(p.children,depth+1);
    return next===p.children?root:R.cloneElement(root,{children:next});
  }
  function kind(name){
    if(/^(?:Main|App|Mobile|Home|Redesign|TabsV2)?BottomTab(?:s)?Bar(?:Container)?$|^TabsV2TabBar$/.test(name))return "bar";
    if(/^(?:InAppNotification(?:Banner|Card|View)?|MessageNotificationBanner|NotificationBanner|NotificationToast|InAppNotificationToast|InAppMessageNotification|MessageNotificationToast|ToastView|ToastCard|ToastContent|Toast)$/.test(name))return "banner";
    if(/^(?:PrivateChannels|PrivateChannelList|ChannelList|ChannelListScreen|GuildChannelList|MessagesScreen|ChatView|ChatScreen|MessageList|DMList|FriendsList|YouScreen|UserProfileTab|NotificationsScreen|HomeScreen|SearchResultsList)$/.test(name))return "list";
  }
  function attach(mod,key,name){
    const type=kind(name);
    if(!type || !mod?.[key])return;
    for(let i=0;i<2 && typeof mod[key]==="object" && mod[key];i++){mod=mod[key];key=mod.render?"render":"type";}
    if(typeof mod?.[key]!=="function" || patched.get(mod)?.has(key))return;
    if(mod[key].prototype?.render){mod=mod[key].prototype;key="render";}
    if(patched.get(mod)?.has(key))return;
    const off=patcher.after(key,mod,(_,root)=>{
      if(!active||!R.isValidElement(root))return root;
      try{
        if(type==="list")return enabled("auto")?watchTree(root):root;
        if(root.type===Bar||root.type===Notice||root.type===R.Fragment)return root;
        hits.add(type);
        return h(type==="bar"?Bar:Notice,{child:root,key:root.key});
      }catch{return root;}
    });
    if(typeof off==="function"){
      undo.push(off);
      if(!patched.has(mod))patched.set(mod,new Set());
      patched.get(mod).add(key);
    }
  }
  function scan(force=false){
    if(!active)return;
    const mods=metro.modules;
    if(mods)for(const m of typeof mods.values==="function"?mods.values():Object.values(mods)){
      try{
        if(!m?.isInitialized||m.hasError||!m.__filePath||(!force&&seen.has(m)))continue;
        seen.add(m);
        const file=m.__filePath;
        if(!/tabbar|bottomtab|toast|notification|channel|chat|list|youscreen|profiletab|homescreen/i.test(file))continue;
        const exp=m.publicModule?.exports;
        if(!exp)continue;
        attach(exp,"default",file.split("/").pop().replace(/(?:\.native)?\.[jt]sx?$/,""));
        for(const k of Object.keys(exp))if(/^[A-Z]/.test(k))attach(exp,k,k);
      }catch{}
    }
    if(force)for(const n of ["BottomTabBar","MainBottomTabBar","InAppNotification","InAppNotificationBanner","NotificationBanner","Toast","PrivateChannels","ChannelList","ChatView","MessageList"]){
      try{attach(metro.findByName?.(n,false),"default",n);}catch{}
    }
  }
  function Settings(){
    const [,update]=R.useReducer(n=>n+1,0);
    subscribe();
    const p=palette();
    const [target,select]=R.useState("customColor");
    const value=key=>key==="customColor"?p.highlight:p[key];
    const [values,setValues]=R.useState(hsv(p.highlight));
    const [draft,setDraft]=R.useState(p.highlight.toUpperCase());
    const [seq,preview]=R.useReducer(n=>n+1,0);
    const [status,setStatus]=R.useState("");
    const selected=value(target);
    R.useEffect(()=>{
      if(rgb(values)!==selected){setValues(hsv(selected));setDraft(selected.toUpperCase());}
    },[selected,target]);
    function choose(key){
      const color=value(key);
      select(key);setValues(hsv(color));setDraft(color.toUpperCase());
    }
    function save(color){
      if(prefs[target]!==color){prefs[target]=color;notify();}
    }
    function change(next){
      const color=rgb(next);
      setValues(next);setDraft(color.toUpperCase());save(color);
    }
    function edit(value){
      setDraft(value);
      const color=hex(value);
      if(color){save(color);setValues(hsv(color));}
    }
    function reset(){
      for(const key of ["customColor","accent","background","foreground"])delete prefs[key];
      const color=palette().auto;
      select("customColor");setValues(hsv(color));setDraft(color.toUpperCase());notify();update();
    }
    const text=(s,style)=>h(Text,{style:{fontSize:16,color:p.primary,fontWeight:"600",...style}},s);
    const hint={color:p.muted,fontSize:13,lineHeight:19,fontWeight:"400"};
    const row={flexDirection:"row",alignItems:"center"};
    const card={backgroundColor:p.surface,borderRadius:18,padding:16,marginBottom:16};
    const segments=(items,current,fn)=>h(View,{style:{...row,gap:4,marginVertical:10}},
      ...items.map(([key,label])=>h(Pressable,{key,accessibilityRole:"button",accessibilityLabel:label,
        accessibilityState:{selected:key===current},onPress:()=>fn(key),
        style:{flex:1,minHeight:44,justifyContent:"center",alignItems:"center",borderRadius:12,backgroundColor:key===current?p.highlight:p.base}},
        text(label,{fontSize:13,color:key===current?ink(p.highlight,p.primary):ink(p.base,p.primary)}))));
    function testToast(){
      try{
        if(!toasts?.open)throw Error();
        toasts.open("ghostui-test-"+Date.now(),{text:"GhostUI  •  Your notification style"});
        setStatus("Test sent to Discord. Real banners may use a different layout.");
      }catch{setStatus("This build has no compatible toast preview.");}
    }
    const option=(key,title,desc)=>h(View,{style:{...row,paddingVertical:10}},
      h(View,{style:{flex:1,paddingRight:12}},text(title),text(desc,{...hint,marginTop:4})),
      h(Switch,{value:enabled(key),accessibilityLabel:title,trackColor:{false:"#474c5e",true:accent()},thumbColor:"#ffffff",
        onValueChange:v=>{prefs[key]=v;show();notify();update();preview();}}));
    const action=(title,onPress)=>h(Pressable,{accessibilityRole:"button",accessibilityLabel:title,onPress,style:{padding:13,alignItems:"center",backgroundColor:p.surface,borderRadius:14,marginBottom:10}},text(title,{color:ink(p.surface,p.highlight)}));
    const sample=h(View,{style:{...row,padding:14,backgroundColor:p.surface,borderRadius:12}},
      h(Pulse),h(View,{style:{flex:1,marginLeft:12}},text("New message",{fontSize:15}),text("GhostUI notification preview",hint)),text("now",hint));
    return h(ScrollView,{keyboardShouldPersistTaps:"handled",style:{backgroundColor:p.base},contentContainerStyle:{padding:18,paddingBottom:52}},
      text("GhostUI 1.3",{color:ink(p.base,p.primary),fontSize:27,fontWeight:"800",marginBottom:6}),text("Navigation & in-app notifications",{...hint,marginBottom:20}),
      h(View,{style:{marginBottom:14}},h(Notice,{key:String(seq),child:sample,preview:true})),
      action("Send test toast",testToast),
      !!status&&text(status,{...hint,marginBottom:12}),
      h(View,{style:card},
        text("Notification colors"),
        text(prefs.customColor||prefs.background||prefs.foreground||accents[prefs.accent]?"Custom colors override the theme.":"Following your Discord theme.",hint),
        segments([["customColor","Accent"],["background","Background"],["foreground","Text"]],target,choose),
        h(View,{style:{...row,justifyContent:"space-between"}},
          text("HEX color"),
          h(View,{style:{...row,backgroundColor:p.base,paddingHorizontal:10,borderRadius:12}},
            h(View,{style:{backgroundColor:selected,width:22,height:22,borderRadius:6,borderColor:"#757b88",borderWidth:1}}),
            h(N.TextInput,{accessibilityLabel:"HEX color",value:draft,onChangeText:edit,autoCapitalize:"characters",
              autoCorrect:false,autoComplete:"off",maxLength:7,selectTextOnFocus:true,
              onBlur:()=>setDraft(selected.toUpperCase()),style:{color:ink(p.base,p.primary),fontFamily:"monospace",fontSize:15,width:92,padding:8,height:44}}))),
        !hex(draft)&&text("Enter six hex digits, like #B8B8B8.",{...hint,color:ink(p.surface,"#ffafbc"),marginTop:6}),
        values[1]===0&&text("Raise saturation for color. Keep it at zero for grey.",{...hint,marginTop:8}),
        ...[0,1,2].map(index=>h(Rail,{key:index,index,values,change})),
        h(View,{style:{...row,justifyContent:"space-between",marginTop:5}},
          text("Saved automatically",hint),
          h(Pressable,{accessibilityRole:"button",accessibilityLabel:"Reset to grey",onPress:()=>change(hsv("#b8b8b8")),style:{paddingVertical:10}},
            text("Reset to grey",{fontSize:14,color:p.primary})))),
      p.content!==p.foreground&&text("Preview text adjusted for contrast.",{...hint,marginBottom:12}),
      action("Use Discord theme colors",reset),
      h(View,{style:card},
        text("Shape"),
        segments([["pill","Pill"],["soft","Rounded"],["flat","Square"]],prefs.shape||"pill",v=>{prefs.shape=v;notify();update();}),
        text("Border"),
        segments([["stripe","Stripe"],["outline","Outline"],["none","None"]],prefs.border||"stripe",v=>{prefs.border=v;notify();update();})),
      action("Replay preview",preview),
      h(View,{style:card},option("auto","Auto-hide navigation","Scroll down to hide the bottom bar. Scroll up or pause to bring it back."),
        option("notices","Custom notifications","Restyle supported Discord banners and toasts."),
        option("motion","Animations","Slide and fade the bar and banners.")),
      action("Rescan screens",()=>{scan(true);show();update();}),
      text("GhostUI 1.3  •  Seen: "+([...hits].join(", ")||"no matching screens yet"),hint),
      text("Uses Discord’s existing notices. Android system notifications stay unchanged.",{...hint,marginTop:10}));
  }
  return {
    settings:Settings,
    onLoad(){
      if(active)return;
      active=true;
      try{themes=metro.findByStoreName?.("ThemeStore");}catch{}
      try{const colors=metro.findByProps?.("SemanticColor")?.default;resolver=colors?.meta??colors?.internal;}catch{}
      try{
        if(themes?.addChangeListener){themes.addChangeListener(notify);undo.push(()=>themes.removeChangeListener?.(notify));}
        const sub=N.Appearance?.addChangeListener?.(notify);
        if(sub?.remove)undo.push(()=>sub.remove());
      }catch{}
      try{listenScroll();}catch{}
      if(typeof toasts?.open==="function")try{
        undo.push(patcher.before("open",toasts,args=>{
          const item=args[1];
          if(active&&enabled("notices")&&item&&typeof item.text==="string"&&!item.icon){
            args[1]={...item,icon:Pulse};hits.add("toast");
          }
        }));
      }catch{}
      scan(true);
      scanTimer=setInterval(()=>scan(false),6000);
    },
    onUnload(){
      active=false;show();notify();clearInterval(scanTimer);
      while(undo.length){try{undo.pop()();}catch{}}
      themes=resolver=undefined;patched=new WeakMap();seen=new WeakSet();hits.clear();
    }
  };
})()

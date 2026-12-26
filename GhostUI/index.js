(() => {
  "use strict";
  const {metro,patcher,plugin}=vendetta;
  const {React:R,ReactNative:N,toasts}=metro.common;
  const {View,Text,Animated,ScrollView,Switch,Pressable}=N;
  const h=R.createElement, prefs=plugin.storage;
  const enabled=k=>prefs[k]!==false;
  const accents=["#87ecce","#b6a2ff","#8dcbff","#ffadbc","#b8b8b8"];
  const accent=()=>accents[prefs.accent]||accents[4];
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
    return h(View,{style:{height:20,width:20,alignItems:"center",justifyContent:"center",backgroundColor:accent()==="#b8b8b8"?"#303030":"#182b2e",borderRadius:10}},
      h(View,{style:{height:9,width:9,borderRadius:5,backgroundColor:accent()}}));
  }
  const pill=()=>({backgroundColor:"#14171f",borderRadius:24,borderWidth:1,borderColor:"#393f4e",borderLeftWidth:3,borderLeftColor:accent(),overflow:"hidden"});
  function Notice({child,preview}){
    subscribe();
    const enter=R.useRef(new Animated.Value(0)).current;
    R.useEffect(()=>{
      const anim=Animated.timing(enter,{toValue:1,duration:enabled("motion")?230:0,useNativeDriver:true});
      anim.start();return ()=>anim.stop();
    },[]);
    if(!active||!enabled("notices"))return child;
    const original=child.props.style;
    const style=typeof original==="function"?state=>[original(state),pill()]:[original,pill()];
    const card=R.cloneElement(child,{style});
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
    if(/^(?:InAppNotification(?:Banner|Card|View)?|MessageNotificationBanner|NotificationBanner|NotificationToast|ToastView|ToastCard|Toast)$/.test(name))return "banner";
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
    const [seq,preview]=R.useReducer(n=>n+1,0);
    const text=(s,style)=>h(Text,{style:{fontSize:16,color:"#f3f5fc",fontWeight:"600",...style}},s);
    const hint={color:"#a6adbc",fontSize:13,lineHeight:19,fontWeight:"400"};
    const row={flexDirection:"row",alignItems:"center"};
    const card={backgroundColor:"#1d202a",borderRadius:18,padding:16,marginBottom:16};
    const option=(key,title,desc)=>h(View,{style:{...row,paddingVertical:10}},
      h(View,{style:{flex:1,paddingRight:12}},text(title),text(desc,{...hint,marginTop:4})),
      h(Switch,{value:enabled(key),accessibilityLabel:title,trackColor:{false:"#474c5e",true:accent()},thumbColor:"#ffffff",
        onValueChange:v=>{prefs[key]=v;show();notify();update();preview();}}));
    const action=(title,onPress)=>h(Pressable,{accessibilityRole:"button",accessibilityLabel:title,onPress,style:{padding:13,alignItems:"center",backgroundColor:"#272c39",borderRadius:14,marginBottom:10}},text(title,{color:accent()}));
    const sample=h(View,{style:{...row,padding:14,backgroundColor:"#252938",borderRadius:12}},
      h(Pulse),h(View,{style:{flex:1,marginLeft:12}},text("New message",{fontSize:15}),text("GhostUI notification preview",hint)),text("now",hint));
    return h(ScrollView,{style:{backgroundColor:"#101218"},contentContainerStyle:{padding:18,paddingBottom:52}},
      text("GhostUI",{fontSize:27,fontWeight:"800",marginBottom:6}),text("Navigation & in-app notifications",{...hint,marginBottom:20}),
      h(View,{style:{marginBottom:14}},h(Notice,{key:String(seq),child:sample,preview:true})),
      action("Replay preview",preview),
      h(View,{style:card},option("auto","Auto-hide navigation","Scroll down to hide the bottom bar. Scroll up or pause to bring it back."),
        option("notices","Notification pills","Restyle supported Discord banners and toasts."),
        option("motion","Animations","Slide and fade the bar and banners.")),
      h(View,{style:card},text("Accent color"),h(View,{style:{...row,marginTop:12,justifyContent:"space-around"}},
        ...accents.map((c,i)=>h(Pressable,{key:c,accessibilityRole:"button",accessibilityLabel:["Mint","Lavender","Sky","Rose","Grey"][i],accessibilityState:{selected:accent()===c},
          onPress:()=>{prefs.accent=i;notify();update();preview();},style:{width:44,height:44,borderRadius:22,alignItems:"center",justifyContent:"center",backgroundColor:c}},
          text(c===accent()?"✓":"",{fontSize:20,color:"#101218"}))))),
      action("Rescan screens",()=>{scan(true);show();update();}),
      text("GhostUI 1.1  •  Seen: "+([...hits].join(", ")||"no matching screens yet"),hint),
      text("Uses Discord’s existing notices. Android system notifications stay unchanged.",{...hint,marginTop:10}));
  }
  return {
    settings:Settings,
    onLoad(){
      if(active)return;
      active=true;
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
      patched=new WeakMap();seen=new WeakSet();hits.clear();
    }
  };
})()

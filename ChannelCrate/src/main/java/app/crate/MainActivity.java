package app.crate;

import android.app.*;
import android.content.*;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.*;
import android.view.*;
import android.widget.*;
import org.json.*;
import java.util.*;
import java.io.*;
import java.net.*;
import java.util.concurrent.*;

public class MainActivity extends Activity {
    static final int MINT=0xff87f5cf, INK=0xff0d1218, PANEL=0xff1a232e, WHITE=0xfff3f6fa, MUTED=0xffaebdcc;
    final ExecutorService worker=Executors.newSingleThreadExecutor();
    final List<String> urls=new ArrayList<>();
    final Set<String> selected=new HashSet<>(), queued=new HashSet<>();
    LinearLayout root;
    EditText channel, paste, key;
    TextView status;
    Button scan, download, toggle;
    ListView list;
    ArrayAdapter<String> rows;
    volatile int generation;

    int dp(int x){return Math.round(x*getResources().getDisplayMetrics().density);}
    GradientDrawable bg(int color){
        GradientDrawable g=new GradientDrawable();
        g.setColor(color); g.setCornerRadius(dp(14)); return g;
    }
    void add(LinearLayout parent,View child,int height){
        LinearLayout.LayoutParams p=new LinearLayout.LayoutParams(parent==root?-1:0,height,parent==root?0:1);
        p.setMargins(dp(3),dp(4),dp(3),dp(4)); parent.addView(child,p);
    }
    LinearLayout row(){LinearLayout r=new LinearLayout(this); add(root,r,-2); return r;}
    TextView label(String s,int size,int color){
        TextView t=new TextView(this); t.setText(s); t.setTextSize(size); t.setTextColor(color); add(root,t,-2); return t;
    }
    EditText field(String hint,int lines){
        EditText e=new EditText(this); e.setHint(hint); e.setHintTextColor(MUTED); e.setTextColor(WHITE);
        e.setTextSize(15); e.setBackground(bg(PANEL)); e.setPadding(dp(14),dp(10),dp(14),dp(10));
        if(lines==1)e.setSingleLine(); else e.setLines(lines);
        add(root,e,-2); return e;
    }
    Button button(LinearLayout p,String text,View.OnClickListener action){
        Button b=new Button(this); b.setText(text); b.setAllCaps(false); b.setTextColor(WHITE);
        b.setBackground(bg(PANEL)); b.setOnClickListener(action); add(p,b,dp(50)); return b;
    }
    void open(String url){
        try {startActivity(new Intent(Intent.ACTION_VIEW,Uri.parse(url)));}
        catch(ActivityNotFoundException e){status.setText("Install a browser to open this link.");}
    }
    String input(EditText e){return e.getText().toString().trim();}
    @Override public void onCreate(Bundle state){
        super.onCreate(state);
        ScrollView scroll=new ScrollView(this); scroll.setBackgroundColor(INK);
        scroll.setOnApplyWindowInsetsListener((v,i)->{
            v.setPadding(0,i.getSystemWindowInsetTop(),0,i.getSystemWindowInsetBottom()); return i;
        });
        root=new LinearLayout(this); root.setOrientation(LinearLayout.VERTICAL);
        root.setPadding(dp(16),dp(18),dp(16),dp(24)); scroll.addView(root); setContentView(scroll);
        label("CHANNELCRATE    /    ANDROID",12,MINT).setLetterSpacing(.15f);
        label("Find releases",30,WHITE);
        label("Open a channel or scan public descriptions for creator-provided file links.",14,MUTED);
        channel=field("@artist or YouTube channel URL",1);
        LinearLayout r=row();
        button(r,"Open YouTube",v->{
            String id=Links.channel(input(channel));
            if(id==null){channel.setError("Enter @handle or a channel URL"); return;}
            open("https://www.youtube.com/"+(id.startsWith("@")?"":"channel/")+id+"/videos");
        });
        scan=button(r,"Scan links",v->{
            if(scan.getText().equals("Stop scan")){generation++; finishScan("Scan stopped."); return;}
            String id=Links.channel(input(channel));
            if(id==null){channel.setError("Enter @handle or a channel URL"); return;}
            if(input(key).isEmpty()){
                key.setVisibility(View.VISIBLE); key.requestFocus();
                status.setText("Enter your YouTube Data API v3 key, then tap Scan links again."); return;
            }
            int token=++generation; String secret=input(key);
            scan.setText("Stop scan"); status.setText("Looking up channel…");
            worker.execute(()->lookup(id,secret,token));
        });
        key=field("YouTube Data API key · session only",1);
        key.setInputType(129); key.setVisibility(View.GONE);
        label("Direct downloads",22,WHITE);
        paste=field("Paste authorized HTTPS media or ZIP links here",2);
        r=row();
        button(r,"Add links",v->{
            int before=urls.size(); merge(Links.files(input(paste)));
            if(urls.size()>before)paste.setText("");
            status.setText((urls.size()-before)+" new links added. Only direct media and ZIP files work.");
        });
        button(r,"My Takeout",v->open("https://takeout.google.com/"));
        status=label("Your queue is empty. Add links or scan a channel.",14,MUTED);
        list=new ListView(this); list.setChoiceMode(ListView.CHOICE_MODE_MULTIPLE);
        rows=new ArrayAdapter<String>(this,android.R.layout.simple_list_item_multiple_choice,new ArrayList<String>()){
            @Override public View getView(int i,View view,ViewGroup parent){
                CheckedTextView t=(CheckedTextView)super.getView(i,view,parent);
                t.setTextColor(WHITE); t.setTextSize(14); t.setSingleLine(false);
                t.setPadding(dp(8),dp(10),dp(8),dp(10)); return t;
            }
        };
        list.setAdapter(rows); list.setVisibility(View.GONE); add(root,list,dp(240));
        list.setOnTouchListener((v,e)->{v.getParent().requestDisallowInterceptTouchEvent(true);return false;});
        list.setOnItemClickListener((p,v,i,l)->{
            if(list.isItemChecked(i))selected.add(urls.get(i)); else selected.remove(urls.get(i)); refresh();
        });
        r=row();
        toggle=button(r,"Select all",v->{
            boolean all=selected.size()!=urls.size(); selected.clear();
            if(all) selected.addAll(urls);
            for(int i=0;i<urls.size();i++)list.setItemChecked(i,all);
            refresh();
        });
        button(r,"Clear list",v->{generation++; urls.clear(); selected.clear(); list.clearChoices(); rows.clear(); finishScan("Queue cleared.");});
        download=button(root,"Download",v->confirm()); download.setBackground(bg(MINT)); download.setTextColor(INK);
        label("Review each source and save only files you have permission to download. YouTube playback stays in YouTube.",13,MUTED);
        refresh();
    }
    void refresh(){
        list.setVisibility(urls.isEmpty()?View.GONE:View.VISIBLE);
        toggle.setText(!urls.isEmpty()&&selected.size()==urls.size()?"Deselect all":"Select all");
        download.setText("Download selected  ·  "+selected.size());
        download.setEnabled(!selected.isEmpty()); download.setAlpha(selected.isEmpty()?.45f:1f);
    }
    void merge(Set<String> incoming){
        Set<String> seen=new HashSet<>(urls);
        for(String url:incoming)if(!queued.contains(url)&&seen.add(url)){
            urls.add(url); rows.add(URI.create(url).getHost()+"\n"+Links.filename(url));
        }
        refresh();
    }
    void confirm(){
        List<String> batch=new ArrayList<>(selected);
        new AlertDialog.Builder(this).setTitle("Download "+batch.size()+" files?")
            .setMessage("Android will queue these files in Downloads/ChannelCrate. Mobile data may be used. Links from descriptions are unverified.")
            .setNegativeButton("Cancel",null).setPositiveButton("Download",(d,w)->{
                generation++; scan.setText("Scan links"); download.setEnabled(false); selected.clear(); list.clearChoices(); list.invalidateViews();
                status.setText("Queueing files…");
                worker.execute(()->{
                    Set<String> done=new HashSet<>();
                    DownloadManager manager=getSystemService(DownloadManager.class);
                    for(String url:batch){
                        try {
                            String name=Links.filename(url);
                            manager.enqueue(new DownloadManager.Request(Uri.parse(url)).setTitle(name)
                                .setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
                                .setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS,
                                    "ChannelCrate/"+UUID.randomUUID().toString().substring(0,8)+"-"+name));
                            done.add(url);
                        } catch(RuntimeException ignored){}
                    }
                    runOnUiThread(()->{
                        queued.addAll(done); Set<String> left=new LinkedHashSet<>(urls); left.removeAll(done);
                        urls.clear(); rows.clear(); list.clearChoices(); selected.clear(); merge(left);
                        status.setText(done.size()+" of "+batch.size()+" queued. Check Android Downloads for progress.");
                    });
                });
            }).show();
    }
    JSONObject api(String path,String secret)throws Exception{
        HttpURLConnection c=(HttpURLConnection)new URL("https://www.googleapis.com/youtube/v3/"+path).openConnection();
        c.setRequestProperty("X-Goog-Api-Key",secret); c.setInstanceFollowRedirects(false);
        c.setConnectTimeout(12000); c.setReadTimeout(18000);
        try(BufferedReader reader=new BufferedReader(new InputStreamReader(c.getInputStream(),"UTF-8"))){
            StringBuilder b=new StringBuilder(); String line;
            while((line=reader.readLine())!=null)b.append(line);
            return new JSONObject(b.toString());
        } finally {c.disconnect();}
    }
    void finishScan(String msg){scan.setText("Scan links"); status.setText(msg); refresh();}
    void lookup(String id,String secret,int token){
        try {
            JSONArray results=api("channels?part=contentDetails&"+(id.startsWith("@")?"forHandle=":"id=")+Uri.encode(id),secret).getJSONArray("items");
            if(results.length()==0){runOnUiThread(()->{if(token==generation)finishScan("Channel not found.");}); return;}
            String uploads=results.getJSONObject(0).getJSONObject("contentDetails").getJSONObject("relatedPlaylists").getString("uploads");
            String next=""; int count=0;
            do {
                if(token!=generation)return;
                JSONObject page=api("playlistItems?part=snippet&maxResults=50&playlistId="+Uri.encode(uploads)+next,secret);
                JSONArray items=page.getJSONArray("items"); Set<String> links=new LinkedHashSet<>();
                for(int i=0;i<items.length();i++)links.addAll(Links.files(items.getJSONObject(i).getJSONObject("snippet").optString("description")));
                count+=items.length(); int total=count;
                next=page.optString("nextPageToken","");
                boolean last=next.isEmpty();
                runOnUiThread(()->{
                    if(token!=generation)return;
                    merge(links);
                    String summary=total+" uploads checked · "+urls.size()+" files in queue";
                    if(last)finishScan(summary); else status.setText(summary);
                });
                if(!last)next="&pageToken="+Uri.encode(next);
            } while(!next.isEmpty());
        } catch(Exception ex){runOnUiThread(()->{if(token==generation)finishScan("Scan failed. Check connection, API key and quota.");});}
    }
    @Override protected void onDestroy(){generation++; worker.shutdown(); super.onDestroy();}
}

package app.crate;

import java.net.URI;
import java.util.*;
import java.util.regex.*;

final class Links {
    static final Pattern CHANNEL = Pattern.compile(
        "^(?:(?:https?://)?(?:(?:www|m|music)\\.)?youtube\\.com/)?(?:channel/)?(@[\\p{L}\\p{M}\\p{N}_.-]+|UC[\\w-]{22})(?:[/?#].*)?$");
    static final Pattern FILE = Pattern.compile("(?i).+\\.(mp3|wav|flac|m4a|ogg|opus|mp4|webm|mov|mkv|aac|zip)$");
    static String channel(String input) {
        Matcher match = CHANNEL.matcher(input.trim());
        return match.matches() ? match.group(1) : null;
    }
    static String filename(String link) {
        try {
            URI uri = URI.create(link);
            String host = uri.getHost();
            if (!"https".equalsIgnoreCase(uri.getScheme()) || host == null || uri.getRawUserInfo()!=null) return null;
            host = host.toLowerCase(Locale.ROOT).replaceFirst("\\.$","");
            for (String domain : new String[]{"googlevideo.com","youtube.com","youtu.be","youtube-nocookie.com"})
                if (host.equals(domain) || host.endsWith("."+domain)) return null;
            String path = uri.getPath();
            String file = path.substring(path.lastIndexOf('/')+1);
            if (!FILE.matcher(file).matches()) return null;
            return file.substring(Math.max(0,file.length()-80)).replaceAll("[^a-zA-Z0-9._-]","_");
        } catch (IllegalArgumentException ex) { return null; }
    }
    static Set<String> files(String input) {
        Set<String> out = new LinkedHashSet<>();
        Matcher m = Pattern.compile("https://[^\\s<>\"“”]+").matcher(input);
        while (m.find()) {
            String url = m.group().replaceFirst("[),.;]+$","");
            if (filename(url)!=null) out.add(url);
        }
        return out;
    }
}

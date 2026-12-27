package app.crate;
import org.junit.Test;
import static org.junit.Assert.*;
public class LinksTest {
    @Test public void channels() {
        assertEquals("@artist",Links.channel("https://music.youtube.com/@artist/videos?x=3"));
        assertEquals("UCabcdefghijklmnopqrstuv",Links.channel("UCabcdefghijklmnopqrstuv"));
        assertNull(Links.channel("https://fake.youtube.com/@artist"));
    }
    @Test public void downloads() {
        assertEquals("my_song.mp3",Links.filename("https://example.org/my%20song.mp3?k=1"));
        assertNull(Links.filename("https://a.googlevideo.com/song.mp3"));
        assertNull(Links.filename("http://example.org/a.zip"));
        assertNull(Links.filename("https://example.org/song.mp3.exe"));
        assertEquals(2,Links.files("https://a.org/a.wav https://a.org/a.wav\nhttps://a.org/b.MP4.").size());
    }
}
